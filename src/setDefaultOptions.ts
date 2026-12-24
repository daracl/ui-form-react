import type { DefaultFormOptions, FormOptions, Message } from './types';
import { DaraForm as CoreDaraForm } from '@daracl/form';

let defaultMessage: Message | undefined;

/**
 * core `DaraForm.setDefaultOptions()` 를 위임한다. 이후 만들어지는 모든 폼의 기본 옵션을 바꾼다
 * (이미 mount 된 폼에는 반영되지 않는다). 앱 진입점에서 `<DaraForm>` 이 mount 되기 전에 한 번 호출한다.
 * @param options 전역 기본 옵션 (바꿀 항목만)
 * @param message 함께 적용할 검증 메시지
 */
export function setDefaultOptions(options: DefaultFormOptions, message?: Message): void {
  CoreDaraForm.setDefaultOptions(options as Partial<FormOptions>, message);
  if (message) defaultMessage = message;
}

/**
 * core 는 `new DaraForm(...)` 마다 전역 메시지를 덮어쓰므로, message prop 없이 폼을 만들면
 * setDefaultOptions 로 지정한 메시지가 사라진다. 마지막 전역 메시지를 기본값으로 넘겨 보정한다.
 * @returns 마지막으로 지정한 전역 메시지
 */
export function getDefaultMessage(): Message | undefined {
  return defaultMessage;
}
