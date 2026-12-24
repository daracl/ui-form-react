import type {
  ConditionInfo,
  DaraForm as CoreDaraForm,
  FieldStyle,
  FileInfo,
  FormChangeEvent,
  FormChangeListener,
  FormField,
  FormOptions,
  GridOptions,
  Message,
  OptionCallback,
  Unsubscribe,
  ValidResult,
  ValuesInfo,
} from '@daracl/form';
import type { CSSProperties, ReactNode, RefObject } from 'react';

export type {
  ConditionInfo,
  CoreDaraForm,
  FieldStyle,
  FileInfo,
  FormChangeEvent,
  FormChangeListener,
  FormField,
  FormOptions,
  GridOptions,
  Message,
  OptionCallback,
  Unsubscribe,
  ValidResult,
  ValuesInfo,
};

/** core FormOptions.mode 값 (core 는 FORM_MODE 타입을 index 에서 export 하지 않아 여기서 파생한다) */
export type FormMode = NonNullable<FormOptions['mode']>;

/**
 * `setDefaultOptions()` 에 넘기는 전역 기본 옵션.
 * core 는 기존 기본값 위에 merge 하므로 바꾸고 싶은 항목만 지정할 수 있도록 부분 타입으로 노출한다.
 */
export type DefaultFormOptions = Partial<Omit<FormOptions, 'style'>> & {
  style?: Partial<FormOptions['style']>;
};

/** 폼 값 객체 */
export type FormValues = Record<string, any>;

/**
 * `<DaraForm ref>` 로 얻는 핸들. core DaraForm 메서드를 위임하고, React 쪽 구독(subscribe)을 제공한다.
 * 핸들 객체는 컴포넌트 수명 동안 같은 객체로 유지되며, core 인스턴스는 `form` 으로 읽는다.
 */
export interface DaraFormHandle {
  /** 현재 core DaraForm 인스턴스. mount 이전과 unmount 이후에는 null 이다. */
  readonly form: CoreDaraForm | null;
  /**
   * 폼 상태(값/조건부 노출/검증 표시 등) 변경 구독. core 인스턴스가 다시 만들어져도 구독은 유지된다.
   * 알림은 마이크로태스크 단위로 모아서 한 번 보낸다.
   * @param listener 변경 시 호출되는 함수
   * @returns 구독 해제 함수
   */
  subscribe: (listener: () => void) => () => void;
  /** 변경 알림마다 1씩 증가하는 값 (useSyncExternalStore 스냅샷용) */
  getVersion: () => number;

  /** isValid=true 이면 검증 후 값을 resolve 하는 Promise 를 반환한다 (검증 실패 시 reject) */
  getValue: {
    <T = FormValues>(isValid: true): Promise<T>;
    <T = FormValues>(isValid?: false): T;
  };
  /** isValid=true 이면 검증 후 FormData 를 resolve 하는 Promise 를 반환한다 */
  getFormDataValue: {
    (isValid: true): Promise<FormData>;
    (isValid?: false): FormData;
  };
  setValue: (values: FormValues, dataClear?: boolean) => void;
  getFieldValue: (name: string) => any;
  setFieldValue: (name: string, value: any) => void;
  /** dropdown/radio/checkbox 등의 listItem.list 교체 */
  setFieldItems: (name: string, items: any) => boolean;
  getField: (name: string) => ReturnType<CoreDaraForm['getField']> | undefined;
  getFieldElement: (name: string) => any;
  getFields: () => any[];
  /** fields 전체 교체 (core setFields) */
  setFields: (fields: FormField[]) => void;
  isValidForm: () => boolean;
  validForm: () => any[];
  isValidField: (name: string) => boolean;
  resetForm: () => void;
  resetField: (name: string) => void;
  addField: (field: FormField) => void;
  removeField: (name: string) => void;
  setFieldDisabled: (name: string, flag: boolean) => boolean;
  setFieldDescription: (name: string, desc: string) => boolean;
  /** form mode 변경 (new | modify | view) */
  changeMode: (mode: FormMode) => void;
  conditionCheck: () => void;
  getOptions: () => ReturnType<CoreDaraForm['getOptions']> | undefined;
}

export interface DaraFormProps {
  /** core FormOptions (fields 포함). mount 시 한 번만 전달한다. 다시 만들려면 `key` 를 바꾼다. mode 변경은 반영한다. */
  options: FormOptions;
  /** 검증 메시지 (DaraForm.setMessage 와 같은 대상) */
  message?: Message;
  /** 바깥 컨테이너 div 의 id */
  id?: string;
  /** 바깥 컨테이너 div 의 class. core 가 관리하는 `<form>` 에는 붙이지 않는다. */
  className?: string;
  /** 바깥 컨테이너 div 의 style */
  style?: CSSProperties;
  /** `<form>` 의 형제로 렌더링된다. 하위에서 useDaraFormContext / useDaraField 를 쓸 수 있다. */
  children?: ReactNode;
  /** core 인스턴스 생성 직후 */
  onReady?: (form: CoreDaraForm) => void;
  /** core 인스턴스 destroy 직전 */
  onBeforeDestroy?: (form: CoreDaraForm) => void;
  /** 값/상태 변경 알림 (마이크로태스크 단위로 모아서 호출) */
  onValuesChange?: (values: FormValues, form: CoreDaraForm) => void;
}

/** useDaraField / useDaraFormValues 가 받는 폼 지정 방식. 생략하면 가장 가까운 `<DaraForm>` 컨텍스트를 쓴다. */
export type DaraFormSource = DaraFormHandle | RefObject<DaraFormHandle | null> | null | undefined;
