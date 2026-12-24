import type { DaraFormSource, FormValues } from './types';
import { useMemo } from 'react';
import { useFormVersion } from './useFormVersion';

/**
 * 폼 전체 값(core `getValue(false)`)을 읽는다. 값이 바뀌면 다시 렌더링된다.
 * 반환 객체는 읽기 전용으로 쓴다. 값을 바꾸려면 핸들의 setValue / setFieldValue 를 쓴다.
 * @param source 폼 지정. 생략하면 가장 가까운 `<DaraForm>`
 * @returns 폼 값 (mount 전에는 빈 객체)
 */
export function useDaraFormValues<T extends FormValues = FormValues>(source?: DaraFormSource): T {
  const { handle, version } = useFormVersion(source);
  const form = handle?.form;

  return useMemo(() => (form ? form.getValue<T>(false) : ({} as T)), [form, version]);
}
