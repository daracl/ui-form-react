import type { CoreDaraForm, DaraFormHandle } from './types';
import { collectFieldRoots, collectFormRoots, unmountRoots } from './nestedRoots';

/** createFormHandle 이 돌려주는 내부용 확장 핸들 (공개 타입에는 노출하지 않는다) */
export interface InternalFormHandle extends DaraFormHandle {
  /** core 인스턴스 연결/해제. 연결과 해제 모두 구독자에게 알린다. */
  attach: (form: CoreDaraForm | null) => void;
  /** 구독자에게 변경을 알린다 (마이크로태스크 단위로 모은다) */
  notify: () => void;
}

/**
 * `<DaraForm>` 하나에 대응하는 핸들(외부 저장소)을 만든다.
 *
 * core 는 값 커밋 · 조건부 재계산 경로에서 subscribe 알림을 보내지만, 입력 이벤트는
 * "알림 → 검증 메시지 표시" 순서로 처리된다. 알림을 마이크로태스크로 미뤄서
 * React 가 상태를 읽을 때는 검증 결과까지 반영되어 있도록 한다.
 */
export function createFormHandle(): InternalFormHandle {
  let form: CoreDaraForm | null = null;
  let version = 0;
  let scheduled = false;
  let coreUnsubscribe: (() => void) | null = null;
  const listeners = new Set<() => void>();

  function notify() {
    if (scheduled) return;
    scheduled = true;
    queueMicrotask(() => {
      scheduled = false;
      version += 1;
      listeners.forEach((listener) => listener());
    });
  }

  function attach(next: CoreDaraForm | null) {
    coreUnsubscribe?.();
    coreUnsubscribe = null;
    form = next;
    if (next) {
      const unsubscribe = next.subscribe(() => notify());
      // destroy() 가 인스턴스 필드를 모두 지우므로 해제 시 예외가 날 수 있어 막는다
      coreUnsubscribe = () => {
        try {
          unsubscribe();
        } catch {
          // 이미 destroy 된 인스턴스
        }
      };
    }
    notify();
  }

  /** core 호출 뒤 알림을 보낸다. setFieldItems / setFieldDisabled 등은 core 가 알리지 않는다. */
  function mutate<T>(action: (instance: CoreDaraForm) => T, fallback: T): T {
    if (!form) return fallback;
    try {
      return action(form);
    } finally {
      notify();
    }
  }

  const handle: InternalFormHandle = {
    get form() {
      return form;
    },
    attach,
    notify,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getVersion: () => version,

    getValue: ((isValid?: boolean) => {
      if (!form) return isValid ? Promise.resolve({}) : {};
      return isValid ? form.getValue(true) : form.getValue(false);
    }) as DaraFormHandle['getValue'],
    getFormDataValue: ((isValid?: boolean) => {
      if (!form) return isValid ? Promise.resolve(new FormData()) : new FormData();
      return isValid ? form.getFormDataValue(true) : form.getFormDataValue(false);
    }) as DaraFormHandle['getFormDataValue'],
    setValue: (values, dataClear) => mutate((f) => f.setValue(values, dataClear), undefined),
    getFieldValue: (name) => form?.getFieldValue(name),
    setFieldValue: (name, value) => mutate((f) => f.setFieldValue(name, value), undefined),
    setFieldItems: (name, items) => mutate((f) => f.setFieldItems(name, items), false),
    getField: (name) => form?.getField(name),
    getFieldElement: (name) => form?.getFieldElement(name),
    getFields: () => form?.getFields() ?? [],
    setFields: (fields) =>
      mutate((f) => {
        // 기존 필드에 마운트된 React 루트를 먼저 모아 두고, 교체 후 정리한다
        const roots = collectFormRoots(f);
        f.setFields(fields as Parameters<CoreDaraForm['setFields']>[0]);
        unmountRoots(roots);
      }, undefined),
    isValidForm: () => mutate((f) => f.isValidForm(), true),
    validForm: () => mutate((f) => f.validForm(), [] as any[]),
    isValidField: (name) => mutate((f) => f.isValidField(name), true),
    resetForm: () => mutate((f) => f.resetForm(), undefined),
    resetField: (name) => mutate((f) => f.resetField(name), undefined),
    addField: (field) => mutate((f) => f.addField(field), undefined),
    removeField: (name) =>
      mutate((f) => {
        const fieldInfo = f.getField(name);
        const roots = fieldInfo ? collectFieldRoots(f, fieldInfo) : [];
        f.removeField(name);
        // core 에는 custom renderer 의 unmount 훅이 없으므로 제거된 필드의 React 루트를 직접 정리한다
        unmountRoots(roots);
      }, undefined),
    setFieldDisabled: (name, flag) => mutate((f) => f.setFieldDisabled(name, flag), false),
    setFieldDescription: (name, desc) => mutate((f) => f.setFieldDescription(name, desc), false),
    changeMode: (mode) => mutate((f) => f.changeMode(mode), undefined),
    conditionCheck: () => mutate((f) => f.conditionCheck(), undefined),
    getOptions: () => form?.getOptions(),
  };

  return handle;
}
