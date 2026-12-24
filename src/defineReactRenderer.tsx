import type { ComponentType, Ref } from 'react';
import type { Root } from 'react-dom/client';
import type { CoreDaraForm, FormField } from './types';
import { createRef } from 'react';
import { createRoot } from 'react-dom/client';
import { REACT_ROOT_KEY } from './nestedRoots';

/** renderType:"custom" 필드 컴포넌트가 받는 props */
export interface ReactFieldProps<V = any> {
  /** core 가 관리하는 필드 정보 (name, label, required, rendererOptions ...) */
  field: FormField;
  /** 현재 값. core 의 setValue / resetForm 으로 바뀌면 다시 렌더링된다. */
  value: V;
  /** 값 변경. core 의 onChange 콜백 · conditional 재계산 · 검증 표시를 거친다. */
  onChange: (value: V) => void;
  /** core DaraForm 인스턴스 */
  form: CoreDaraForm;
}

/** custom 필드 컴포넌트가 ref 로 노출할 수 있는 메서드 (모두 선택) */
export interface ReactFieldHandle {
  /** 검증 실패 시 core 가 첫 번째 오류 필드에 focus 할 때 호출된다 */
  focus?: () => void;
}

/** defineReactRenderer 가 받는 컴포넌트 타입 */
export type ReactFieldComponent<V = any, P extends object = object> = ComponentType<ReactFieldProps<V> & P & { ref?: Ref<ReactFieldHandle> }>;

/** core CustomRenderer 가 hook 메서드를 호출할 때 바인딩하는 this (필요한 부분만) */
interface RendererThis {
  [REACT_ROOT_KEY]?: Root;
  __daraReactState?: RendererState;
  setValue: (value: unknown, changeCheckFlag?: boolean) => void;
  valid: () => unknown;
  getForm: () => CoreDaraForm;
}

interface RendererState {
  element: HTMLElement;
  value: unknown;
  handle: { current: ReactFieldHandle | null };
  render: () => void;
}

/**
 * React 컴포넌트를 core 의 `field.renderer`(custom renderer) 계약에 맞춰 감싼다.
 *
 * - 필드마다 독립된 React 루트를 `.df-field` 에 만든다. 루트 정리는 `<DaraForm>` 의 unmount /
 *   removeField / setFields 에서 wrapper 가 처리한다 (core 에 unmount 훅이 없다).
 * - 값은 wrapper 가 보관하고 컴포넌트에 `value` 로 내려주는 controlled 방식이다.
 *   React 렌더링이 비동기여도 core 의 getValue() 는 항상 최신 값을 읽는다.
 * - `valid` 훅은 정의하지 않는다. core 기본 검증(required, rule, validator 옵션)이 getValue() 값으로 동작한다.
 *
 * @param Component 필드 컴포넌트
 * @param propsFactory 필드 정보로 추가 props 를 만드는 함수 (선택)
 * @returns `renderType: 'custom'` 필드의 `renderer` 에 넣을 객체
 */
export function defineReactRenderer<V = any, P extends object = object>(Component: ReactFieldComponent<V, P>, propsFactory?: (field: FormField) => P): NonNullable<FormField['renderer']> {
  const renderer = {
    mounted(this: RendererThis, field: FormField, rowElement: HTMLElement) {
      const element = rowElement.querySelector<HTMLElement>('.df-field') ?? rowElement;
      const root = createRoot(element);
      const extraProps = propsFactory ? propsFactory(field) : ({} as P);
      const form = this.getForm();
      const handle = createRef<ReactFieldHandle>();

      const onChange = (next: V) => {
        // 입력 이벤트와 같은 경로: core setValue(onChange 콜백, conditional 재계산) → 검증 표시
        this.setValue(next);
        this.valid();
      };

      const state: RendererState = {
        element,
        value: undefined,
        handle,
        render: () => {
          root.render(<Component {...extraProps} ref={handle} field={field} value={state.value as V} onChange={onChange} form={form} />);
        },
      };

      this[REACT_ROOT_KEY] = root;
      this.__daraReactState = state;

      // core CustomRenderer.setValue() 는 값을 저장하기 전에 onChange 콜백 · conditional 재계산을 실행해서
      // 그 안의 getValue() 가 이전 값을 읽는다. 이 인스턴스에서만 값을 먼저 반영하고 core 처리를 이어간다.
      // (onChange 콜백이 false 를 돌려주면 core 가 이전 값으로 다시 setValue 하므로 그대로 복원된다)
      const coreSetValue = this.setValue.bind(this);
      this.setValue = (value: unknown, changeCheckFlag?: boolean) => {
        state.value = value;
        coreSetValue(value, changeCheckFlag);
      };

      state.render();
    },

    getValue(this: RendererThis) {
      return this.__daraReactState?.value;
    },

    setValue(this: RendererThis, value: unknown) {
      const state = this.__daraReactState;
      if (!state) return;
      state.value = value;
      state.render();
    },

    getElement(this: RendererThis) {
      return this.__daraReactState?.element ?? null;
    },

    focus(this: RendererThis) {
      this.__daraReactState?.handle.current?.focus?.();
    },
  };

  // core 타입은 renderer 를 Renderer 클래스로 선언하지만 실제로는 hook 메서드 객체를 받는다
  return renderer as unknown as NonNullable<FormField['renderer']>;
}
