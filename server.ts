import dns from 'node:dns/promises';
import net from 'node:net';
import path from 'node:path';
import express from 'express';
import dotenv from 'dotenv';
import { GoogleGenAI, Type } from '@google/genai';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json({ limit: '25mb' }));

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in the server environment.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function isPrivateOrBlockedIp(ip: string): boolean {
  const normalized = ip.startsWith('::ffff:') ? ip.slice(7) : ip;
  if (net.isIPv4(normalized)) {
    const parts = normalized.split('.').map(Number);
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }
  if (net.isIPv6(normalized)) {
    const lower = normalized.toLowerCase();
    if (lower === '::' || lower === '::1') return true;
    if (lower.startsWith('fe80:') || lower.startsWith('fc') || lower.startsWith('fd')) return true;
    return false;
  }
  return true;
}

async function assertSafeExternalUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('Invalid image URL format.');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only http and https URLs are supported.');
  }
  const hostname = parsed.hostname.toLowerCase();
  if (
    hostname === 'localhost' ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal')
  ) {
    throw new Error('Local or internal hostnames cannot be fetched.');
  }
  if (net.isIP(hostname)) {
    if (isPrivateOrBlockedIp(hostname)) {
      throw new Error('Private or loopback IP addresses cannot be fetched.');
    }
    return parsed;
  }
  const lookups = await dns.lookup(hostname, { all: true });
  if (!lookups.length) {
    throw new Error('Could not resolve image host.');
  }
  for (const entry of lookups) {
    if (isPrivateOrBlockedIp(entry.address)) {
      throw new Error('Resolved IP belongs to a restricted network range.');
    }
  }
  return parsed;
}

async function fetchWithValidatedRedirects(
  initialUrl: URL,
  acceptHeader: string,
  maxRedirects = 2,
): Promise<{ response: Response; finalUrl: URL }> {
  let currentUrl = initialUrl;
  for (let hop = 0; hop <= maxRedirects; hop++) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    const response = await fetch(currentUrl.toString(), {
      signal: controller.signal,
      redirect: 'manual',
      headers: {
        'User-Agent': 'PhenoPicky-ImageImporter/1.0',
        Accept: acceptHeader,
      },
    });
    clearTimeout(timeout);

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      if (!location || hop === maxRedirects) {
        throw new Error('Image URL redirected too many times or lacked a redirect target.');
      }
      const nextUrl = new URL(location, currentUrl);
      currentUrl = await assertSafeExternalUrl(nextUrl.toString());
      continue;
    }

    return { response, finalUrl: currentUrl };
  }
  throw new Error('Failed to resolve target URL.');
}

function extractMetaImageFromHtml(html: string, baseUrl: URL): string | null {
  const patterns = [
    /<meta[^>]+(?:property|name)=["'](?:og:image|og:image:secure_url|twitter:image|twitter:image:src)["'][^>]+content=["']([^"']+)["'][^>]*>/i,
    /<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["'](?:og:image|og:image:secure_url|twitter:image|twitter:image:src)["'][^>]*>/i,
    /<img[^>]+src=["']([^"']+\.(?:jpe?g|png|webp|gif)(?:\?[^"']*)?)["'][^>]*>/i,
  ];
  for (const regex of patterns) {
    const match = html.match(regex);
    if (match && match[1]) {
      try {
        return new URL(match[1].replace(/&amp;/g, '&'), baseUrl).toString();
      } catch {
        // continue
      }
    }
  }
  return null;
}

app.post('/api/fetch-image', async (req, res) => {
  try {
    const { url } = req.body as { url?: unknown };
    if (typeof url !== 'string' || !url.trim()) {
      return res.status(400).json({ error: 'Please provide a valid image or website URL.' });
    }

    const safeUrl = await assertSafeExternalUrl(url.trim());
    let { response, finalUrl } = await fetchWithValidatedRedirects(
      safeUrl,
      'image/jpeg,image/png,image/webp,image/gif,text/html;q=0.7,*/*;q=0.5',
    );

    if (!response.ok) {
      return res.status(400).json({
        error: `Website returned status ${response.status}.`,
      });
    }

    let contentType = (response.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    const allowedMimeTypes = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif']);

    // If user pasted a webpage URL (e.g. article or profile page), attempt to extract its OpenGraph/primary image
    if (!allowedMimeTypes.has(contentType) && contentType.includes('text/html')) {
      const html = (await response.text()).slice(0, 200000);
      const extractedImgUrl = extractMetaImageFromHtml(html, finalUrl);
      if (!extractedImgUrl) {
        return res.status(400).json({
          error: 'No direct or OpenGraph preview image was found on that webpage. Try pasting the direct image URL.',
        });
      }
      const safeImgUrl = await assertSafeExternalUrl(extractedImgUrl);
      const imgFetch = await fetchWithValidatedRedirects(
        safeImgUrl,
        'image/jpeg,image/png,image/webp,image/gif,*/*;q=0.8',
      );
      response = imgFetch.response;
      if (!response.ok) {
        return res.status(400).json({
          error: `Extracted website image returned status ${response.status}.`,
        });
      }
      contentType = (response.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    }

    if (!allowedMimeTypes.has(contentType)) {
      return res.status(400).json({
        error: 'The URL did not return a supported image format (JPEG, PNG, WebP, or GIF).',
      });
    }

    const arrayBuffer = await response.arrayBuffer();
    if (arrayBuffer.byteLength > 8 * 1024 * 1024) {
      return res.status(400).json({ error: 'Image exceeds the 8 MB import limit.' });
    }

    const normalizedMime = contentType === 'image/jpg' ? 'image/jpeg' : contentType;
    const base64 = Buffer.from(arrayBuffer).toString('base64');
    const dataUrl = `data:${normalizedMime};base64,${base64}`;

    return res.json({ dataUrl, mimeType: normalizedMime });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to fetch image from web URL.';
    return res.status(400).json({ error: message });
  }
});

app.post('/api/analyze-phenotypes', async (req, res) => {
  try {
    const { images, catalogSummary } = req.body as {
      images?: { dataUrl: string; mimeType: string; angle: string }[];
      catalogSummary?: { id: string; name: string; region: string }[];
    };

    if (!Array.isArray(images) || images.length === 0) {
      return res.status(400).json({ error: 'At least one photo is required for phenotype analysis.' });
    }
    if (images.length > 8) {
      return res.status(400).json({ error: 'You can analyze up to 8 photos per scan.' });
    }

    const parts: Array<{ inlineData: { mimeType: string; data: string } } | { text: string }> = [];

    for (let i = 0; i < images.length; i++) {
      const img = images[i];
      if (!img || typeof img.dataUrl !== 'string') continue;
      const commaIdx = img.dataUrl.indexOf(',');
      const base64 = commaIdx >= 0 ? img.dataUrl.slice(commaIdx + 1) : img.dataUrl;
      const mimeType = typeof img.mimeType === 'string' && img.mimeType.startsWith('image/')
        ? img.mimeType
        : 'image/jpeg';
      parts.push({
        text: `Photo ${i + 1} (${img.angle || 'Natural'} view):`,
      });
      parts.push({
        inlineData: {
          mimeType,
          data: base64,
        },
      });
    }

    const catalogListText = Array.isArray(catalogSummary)
      ? catalogSummary.map((c) => `${c.id}: ${c.name} (${c.region})`).join('\n')
      : '';

    parts.push({
      text: `You are an objective physical anthropology & artistic craniofacial morphology assistant for PhenoPicky, a character-design and humanphenotype reference studio modeled on humanphenotypes.net taxonomy.
Analyze the submitted face photo(s) from a purely morphological, artistic, and anatomical perspective (cranial proportion, facial width-to-height, nasal bridge & width, orbital aperture, epicanthic fold, zygomatic projection, mandibular gonial angle, chin contour, lip fullness, hair texture, and skin/hair/eye pigment palette).
Never include derogatory, discriminatory, or biased phrasing. Keep everything respectful, scientific, and geared toward character illustration accuracy.

Select the closest matching morphotype(s) from this catalog (use the exact phenotypeId values below) and estimate their proportional mixture summing to 100%:
${catalogListText}

Return strictly structured JSON matching the schema. All trait numbers are 0-100 calibrated scales:
- cephalicIndex: 0=hyper-dolichocephalic narrow skull, 50=mesocephalic, 100=hyper-brachycephalic broad skull
- facialWidth: 0=very narrow leptoprosopic, 50=mesoprosopic, 100=wide euryprosopic
- jawAngularity: 0=soft tapered oval jaw, 100=broad squared mandibular angle
- chinProjection: 0=delicate/receding, 100=prominent squared chin
- cheekboneProminence: 0=flat malar plane, 100=high/flaring zygomatic arches
- browRidge: 0=vertical smooth forehead, 100=prominent supraorbital ridge
- eyeAperture: 0=narrow almond fissure, 100=wide deep-set round opening
- canthalTilt: 0=downward outer tilt, 50=neutral horizontal, 100=upward outer tilt
- epicanthicFold: 0=absent/deep upper crease, 100=strong medial epicanthic fold
- interocularDistance: 0=close-set, 50=classic 1-eye spacing, 100=wide-set
- nasalBridgeHeight: 0=low/depressed root, 100=high/narrow bridge
- nasalBridgeCurve: 0=concave/upturned, 50=straight, 100=convex/aquiline
- nasalWidth: 0=narrow leptorrhine, 100=broad platyrrhine
- nasalTipTilt: 0=downward tip, 50=neutral, 100=upturned tip
- lipFullness: 0=thin vermilion, 100=full/everted lips
- prognathism: 0=flat orthognathous profile, 100=pronounced alveolar projection
- hairCurl: 0=straight, 50=wavy/curly, 100=tightly coiled
- skinToneIndex: 0=very fair, 100=deep rich melanin`,
    });

    const ai = getGeminiClient();
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: { parts },
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            detectedPhenotypes: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  phenotypeId: { type: Type.STRING },
                  name: { type: Type.STRING },
                  region: { type: Type.STRING },
                  confidencePct: { type: Type.NUMBER },
                  visualCues: { type: Type.STRING },
                },
                required: ['phenotypeId', 'name', 'region', 'confidencePct', 'visualCues'],
              },
            },
            traits: {
              type: Type.OBJECT,
              properties: {
                cephalicIndex: { type: Type.NUMBER },
                facialWidth: { type: Type.NUMBER },
                jawAngularity: { type: Type.NUMBER },
                chinProjection: { type: Type.NUMBER },
                cheekboneProminence: { type: Type.NUMBER },
                browRidge: { type: Type.NUMBER },
                eyeAperture: { type: Type.NUMBER },
                canthalTilt: { type: Type.NUMBER },
                epicanthicFold: { type: Type.NUMBER },
                interocularDistance: { type: Type.NUMBER },
                nasalBridgeHeight: { type: Type.NUMBER },
                nasalBridgeCurve: { type: Type.NUMBER },
                nasalWidth: { type: Type.NUMBER },
                nasalTipTilt: { type: Type.NUMBER },
                lipFullness: { type: Type.NUMBER },
                prognathism: { type: Type.NUMBER },
                hairCurl: { type: Type.NUMBER },
                skinToneIndex: { type: Type.NUMBER },
              },
              required: [
                'cephalicIndex', 'facialWidth', 'jawAngularity', 'chinProjection',
                'cheekboneProminence', 'browRidge', 'eyeAperture', 'canthalTilt',
                'epicanthicFold', 'interocularDistance', 'nasalBridgeHeight',
                'nasalBridgeCurve', 'nasalWidth', 'nasalTipTilt', 'lipFullness',
                'prognathism', 'hairCurl', 'skinToneIndex',
              ],
            },
            skinHex: { type: Type.STRING },
            hairHex: { type: Type.STRING },
            eyeHex: { type: Type.STRING },
            faceShapeLabel: { type: Type.STRING },
            hairTextureLabel: { type: Type.STRING },
            artisticSummary: { type: Type.STRING },
            multiPhotoNotes: { type: Type.STRING },
          },
          required: [
            'detectedPhenotypes', 'traits', 'skinHex', 'hairHex', 'eyeHex',
            'faceShapeLabel', 'hairTextureLabel', 'artisticSummary', 'multiPhotoNotes',
          ],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());
    return res.json({
      ...parsed,
      analyzedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error('Phenotype analysis error:', err);
    const message = err instanceof Error ? err.message : 'Failed to analyze photos.';
    return res.status(500).json({ error: message });
  }
});

app.post('/api/drawing-guide', async (req, res) => {
  try {
    const { mixtureSummary, style, viewAngle, traits, characterNotes } = req.body as {
      mixtureSummary?: string;
      style?: string;
      viewAngle?: string;
      traits?: Record<string, number>;
      characterNotes?: string;
    };

    const ai = getGeminiClient();
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Create a practical, artist-focused step-by-step character drawing guide for PhenoPicky.
Phenotype Composition: ${mixtureSummary || 'Custom Blend'}
Target Art Style: ${style || 'Atelier Realism'}
Camera View Angle: ${viewAngle || 'Front'}
Morphological Parameters (0-100 scale): ${JSON.stringify(traits || {})}
Artist Character Notes: ${characterNotes || 'None provided'}

Provide concrete geometric construction steps (Loomis sphere, thirds/fifths, nasal & malar planes, eye & jaw stylization rules specific to the requested art style while preserving the character's authentic phenotype traits). Keep tone professional, encouraging, and strictly focused on anatomy and illustration technique.`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            styleTitle: { type: Type.STRING },
            constructionSteps: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  stepNumber: { type: Type.INTEGER },
                  title: { type: Type.STRING },
                  instruction: { type: Type.STRING },
                  anatomicalFocus: { type: Type.STRING },
                },
                required: ['stepNumber', 'title', 'instruction', 'anatomicalFocus'],
              },
            },
            proportionRatios: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  label: { type: Type.STRING },
                  value: { type: Type.STRING },
                },
                required: ['label', 'value'],
              },
            },
            shadingNotes: { type: Type.STRING },
          },
          required: ['styleTitle', 'constructionSteps', 'proportionRatios', 'shadingNotes'],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());
    return res.json(parsed);
  } catch (err) {
    console.error('Drawing guide error:', err);
    const message = err instanceof Error ? err.message : 'Failed to generate drawing guide.';
    return res.status(500).json({ error: message });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PhenoPicky studio running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
