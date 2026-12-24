import type { DaraFormHandle } from './types';
import { createContext, useContext } from 'react';

/** `<DaraForm>` 이 하위 트리에 제공하는 핸들 */
export const DaraFormContext = createContext<DaraFormHandle | null>(null);

/**
 * 가장 가까운 `<DaraForm>` 의 핸들을 얻는다. `<DaraForm>` 하위가 아니면 오류를 던진다.
 * core 인스턴스는 `handle.form` 이며 mount 전에는 null 이다.
 * @returns DaraForm 핸들
 */
export function useDaraFormContext(): DaraFormHandle {
  const handle = useContext(DaraFormContext);
  if (!handle) {
    throw new Error('useDaraFormContext() must be called inside a <DaraForm> component tree.');
  }
  return handle;
}
