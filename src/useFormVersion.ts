import type { DaraFormHandle, DaraFormSource } from './types';
import { useCallback, useContext, useSyncExternalStore } from 'react';
import { DaraFormContext } from './context';

const NO_FORM = -1;

function isRefObject(source: DaraFormSource): source is { current: DaraFormHandle | null } {
  return !!source && typeof source === 'object' && 'current' in source && !('subscribe' in source);
}

/**
 * 폼 지정(핸들 · ref · 생략 시 컨텍스트)을 핸들로 바꾸고, 핸들의 변경 알림을 구독한다.
 * 반환하는 version 이 바뀔 때마다 컴포넌트가 다시 렌더링되므로 값은 렌더 중에 core 에서 바로 읽는다.
 * @param source 폼 지정
 * @returns 핸들과 version
 */
export function useFormVersion(source: DaraFormSource): { handle: DaraFormHandle | null; version: number } {
  const contextHandle = useContext(DaraFormContext);
  const resolve = useCallback((): DaraFormHandle | null => {
    const handle = isRefObject(source) ? source.current : source;
    return handle ?? contextHandle;
  }, [source, contextHandle]);

  // ref 는 렌더 시점에 비어 있을 수 있다. 구독은 커밋 이후에 일어나므로 그때 다시 읽는다.
  const subscribe = useCallback((listener: () => void) => resolve()?.subscribe(listener) ?? (() => {}), [resolve]);
  const getSnapshot = () => resolve()?.getVersion() ?? NO_FORM;
  const version = useSyncExternalStore(subscribe, getSnapshot, () => NO_FORM);

  return { handle: resolve(), version };
}
