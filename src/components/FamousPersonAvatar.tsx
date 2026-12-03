import React, { useEffect, useState } from 'react';
import type { FamousPersonRef } from '../data/famousPeople';

const WIKI_CACHE_KEY = 'phenopicky_famous_wiki_thumbs_v1';
const memoryThumbCache = new Map<string, string | null>();
const inflightRequests = new Map<string, Promise<string | null>>();

function loadPersistedCache(): Record<string, string> {
  try {
    const raw = localStorage.getItem(WIKI_CACHE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
}

function persistThumb(title: string, url: string) {
  try {
    const current = loadPersistedCache();
    current[title] = url;
    localStorage.setItem(WIKI_CACHE_KEY, JSON.stringify(current));
  } catch {
    // ignore storage quota errors
  }
}

const MAX_CONCURRENT_WIKI = 4;
let activeWikiRequests = 0;
const wikiWaitQueue: Array<() => void> = [];

async function runWithWikiSlot<T>(task: () => Promise<T>): Promise<T> {
  if (activeWikiRequests >= MAX_CONCURRENT_WIKI) {
    await new Promise<void>((resolve) => {
      wikiWaitQueue.push(resolve);
    });
  }
  activeWikiRequests++;
  try {
    return await task();
  } finally {
    activeWikiRequests--;
    const next = wikiWaitQueue.shift();
    if (next) next();
  }
}

async function fetchWikipediaThumbnail(wikipediaTitle: string): Promise<string | null> {
  if (memoryThumbCache.has(wikipediaTitle)) {
    return memoryThumbCache.get(wikipediaTitle) ?? null;
  }

  const persisted = loadPersistedCache();
  if (persisted[wikipediaTitle]) {
    memoryThumbCache.set(wikipediaTitle, persisted[wikipediaTitle]);
    return persisted[wikipediaTitle];
  }

  const existing = inflightRequests.get(wikipediaTitle);
  if (existing) return existing;

  const promise = runWithWikiSlot(async () => {
    try {
      const res = await fetch(
        `https://en.wikipedia.org/api/rest_v1/page/summary/${wikipediaTitle}`,
        { headers: { Accept: 'application/json' } },
      );
      if (!res.ok) {
        if (res.status !== 429 && res.status < 500) {
          memoryThumbCache.set(wikipediaTitle, null);
        }
        return null;
      }
      const data = (await res.json()) as {
        thumbnail?: { source?: string };
        originalimage?: { source?: string };
      };
      const url = data.thumbnail?.source || data.originalimage?.source || null;
      memoryThumbCache.set(wikipediaTitle, url);
      if (url) persistThumb(wikipediaTitle, url);
      return url;
    } catch {
      return null;
    } finally {
      inflightRequests.delete(wikipediaTitle);
    }
  });

  inflightRequests.set(wikipediaTitle, promise);
  return promise;
}

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

interface FamousPersonAvatarProps {
  person: FamousPersonRef;
  className?: string;
}

export function FamousPersonAvatar({ person, className = 'w-12 h-14' }: FamousPersonAvatarProps) {
  const [src, setSrc] = useState<string | null>(() => {
    if (memoryThumbCache.has(person.wikipediaTitle)) {
      return memoryThumbCache.get(person.wikipediaTitle) ?? null;
    }
    const persisted = loadPersistedCache();
    return persisted[person.wikipediaTitle] || null;
  });
  const [errored, setErrored] = useState(false);

  useEffect(() => {
    let active = true;
    setErrored(false);
    fetchWikipediaThumbnail(person.wikipediaTitle).then((url) => {
      if (active) setSrc(url);
    });
    return () => {
      active = false;
    };
  }, [person.wikipediaTitle]);

  return (
    <div
      className={`relative shrink-0 overflow-hidden bg-neutral-900 border border-black/15 dark:border-white/15 flex items-center justify-center ${className}`}
      style={{ borderRadius: 'calc(var(--pp-radius) - 1px)' }}
    >
      {src && !errored ? (
        <img
          src={src}
          alt={`${person.name} (${person.origin})`}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setErrored(true)}
          className="w-full h-full object-cover object-top"
        />
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-neutral-800 to-neutral-950 text-stone-200 select-none">
          <span className="text-xs font-bold tracking-wider">{getInitials(person.name)}</span>
          <span className="text-[9px] text-yellow-400/80 uppercase tracking-tight mt-0.5">Ref</span>
        </div>
      )}
    </div>
  );
}
