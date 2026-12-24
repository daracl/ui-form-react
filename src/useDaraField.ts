import type { DaraFormSource } from './types';
import { useCallback, useMemo } from 'react';
import { useFormVersion } from './useFormVersion';

export interface UseDaraFieldReturn<V = any> {
  /** 필드 값 (core 에서 바로 읽는다) */
  value: V;
  /** 값 변경 (core setFieldValue 로 위임) */
  setValue: (value: V) => void;
  /** core 가 화면에 표시 중인 검증 오류 메시지. 오류가 없으면 null */
  error: string | null;
  /** conditional 결과에 따른 노출 여부 */
  visible: boolean;
  /** 즉시 다시 검증하고 결과를 반환한다 (core isValidField) */
  revalidate: () => boolean;
  /** 필드에 focus */
  focus: () => void;
}

function rowOf(element: unknown): Element | null {
  const target = element instanceof NodeList || element instanceof HTMLCollection ? element[0] : element;
  return target instanceof Element ? target.closest('.df-row') : null;
}

/**
 * 이름으로 지정한 필드 하나를 core 와 양방향으로 연결한다.
 *
 * 값과 노출 여부는 core 에서 바로 읽고, 오류는 core 가 화면에 표시한 검증 상태(`.df-row.invalid` 의 메시지)를 읽는다.
 * 렌더 중에 검증을 실행하면 아직 입력하지 않은 필드에도 오류가 표시되므로 검증은 실행하지 않는다.
 * @param name 필드 이름
 * @param source 폼 지정. 생략하면 가장 가까운 `<DaraForm>`
 * @returns 필드 상태와 조작 함수
 */
export function useDaraField<V = any>(name: string, source?: DaraFormSource): UseDaraFieldReturn<V> {
  const { handle, version } = useFormVersion(source);
  const form = handle?.form ?? null;

  const state = useMemo(() => {
    const fieldInfo = form?.getField(name) as { $instance?: { isEnableView?: () => boolean } } | undefined;
    if (!form || !fieldInfo) return { value: undefined as V, error: null, visible: true };

    const row = rowOf(form.getFieldElement(name));
    const error = row?.classList.contains('invalid') ? (row.querySelector('.df-help-message')?.textContent?.trim() || null) : null;

    return {
      value: form.getFieldValue(name) as V,
      error,
      visible: fieldInfo.$instance?.isEnableView?.() ?? true,
    };
  }, [form, name, version]);

  const setValue = useCallback((value: V) => handle?.setFieldValue(name, value), [handle, name]);
  const revalidate = useCallback(() => (handle?.getField(name) ? handle.isValidField(name) : true), [handle, name]);
  const focus = useCallback(() => {
    const fieldInfo = handle?.getField(name) as { $instance?: { focus?: () => void } } | undefined;
    fieldInfo?.$instance?.focus?.();
  }, [handle, name]);

  return { ...state, setValue, revalidate, focus };
}
