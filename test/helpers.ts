import { act } from '@testing-library/react';

/** 핸들 알림(마이크로태스크)과 React 렌더링을 모두 처리한다 */
export async function flush(): Promise<void> {
  await act(async () => {
    await Promise.resolve();
  });
}

/** 사용자 입력처럼 input 이벤트를 발생시킨다 */
export async function typeInto(input: HTMLInputElement, value: string): Promise<void> {
  await act(async () => {
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await Promise.resolve();
  });
}
