import type { DaraFormHandle } from './types';
import { useRef } from 'react';

/**
 * `<DaraForm ref={formRef}>` 에 연결하는 타입 지정 ref 를 만든다.
 * @returns DaraForm 핸들 ref
 */
export function useDaraForm() {
  return useRef<DaraFormHandle>(null);
}
