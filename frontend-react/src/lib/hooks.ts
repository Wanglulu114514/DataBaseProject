// lib/hooks.ts — 通用 hooks
import { useEffect, useState, useRef } from "react";

// ── 全局数据缓存 ──────────────────────────────────────────
// 跨组件共享 API 结果，避免重复请求。
// 配合 useKeepAlive 使用：Tab 切换时组件不卸载，数据自然保留；
// 此缓存作为补充：同一组件 remount 或不同组件调用相同 API 时命中。

const _cache = new Map<string, { data: unknown; ts: number }>();
const CACHE_TTL = 2 * 60 * 1000; // 2 分钟

function _runFetch<T>(
  fetcher: () => Promise<T>,
  cacheKey: string | undefined,
  reqRef: React.MutableRefObject<number>,
  setData: (v: T) => void,
  setError: (e: string | null) => void,
  setLoading: (v: boolean) => void,
  showLoading: boolean,
  fallbackOnError: boolean, // true = 出错时不覆盖已有数据
) {
  const id = ++reqRef.current;
  if (showLoading) setLoading(true);
  setError(null);
  fetcher()
    .then((result) => {
      if (id === reqRef.current) {
        setData(result);
        if (cacheKey) _cache.set(cacheKey, { data: result, ts: Date.now() });
      }
    })
    .catch((e: unknown) => {
      if (id === reqRef.current) {
        if (!fallbackOnError) {
          setError(e instanceof Error ? e.message : String(e));
        }
      }
    })
    .finally(() => {
      if (id === reqRef.current) setLoading(false);
    });
}

/** 
 * 通用数据获取 hook，带 loading / error / refresh 状态。
 *
 * 用法：
 *   const { data, loading, error, refresh } = useData(getTopics);
 *
 * @param fetcher   返回 Promise<T> 的函数（通常直接传模块级 API 函数）
 * @param deps      依赖数组，变化时自动重新拉取
 * @param cacheKey  可选缓存键，命中后初始渲染直接返回缓存数据（无 loading）
 */
export function useData<T>(
  fetcher: () => Promise<T>,
  deps: unknown[] = [],
  cacheKey?: string,
) {
  // 检查缓存
  const cached = cacheKey ? _cache.get(cacheKey) : undefined;
  const hasCache = !!cached;

  const [data, setData] = useState<T | null>(
    hasCache ? (cached!.data as T) : null,
  );
  const [loading, setLoading] = useState(!hasCache);
  const [error, setError] = useState<string | null>(null);
  const reqRef = useRef(0);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    _runFetch(fetcher, cacheKey, reqRef, setData, setError, setLoading, !hasCache, hasCache);
  }, deps);

  const refresh = () => {
    _runFetch(fetcher, cacheKey, reqRef, setData, setError, setLoading, true, false);
  };

  return { data, loading, error, refresh };
}

// ── Tab Keep-Alive ────────────────────────────────────────

/** 
 * Tab 组件缓存 hook：首次访问时挂载，之后用 CSS hidden 保持存活。
 *
 * 解决的问题：原来用 {tab === "x" && <C />} 切换 Tab 会卸载组件，
 * 导致组件状态和 useData 数据全部丢失，切回来时重新请求、重新渲染。
 *
 * 用法：
 *   const { shouldRender, isVisible } = useKeepAlive(activeTab, "defaultTab");
 *   {shouldRender("tab1") && (
 *     <div className={isVisible("tab1") ? "" : "hidden"}>
 *       <Tab1 />
 *     </div>
 *   )}
 */
export function useKeepAlive(activeKey: string, initialKey: string) {
  const [mounted, setMounted] = useState<Set<string>>(
    () => new Set([initialKey]),
  );

  useEffect(() => {
    setMounted((prev) => {
      if (prev.has(activeKey)) return prev;
      const next = new Set(prev);
      next.add(activeKey);
      return next;
    });
  }, [activeKey]);

  const shouldRender = (key: string) => mounted.has(key);
  const isVisible = (key: string) => activeKey === key;

  return { shouldRender, isVisible };
}
