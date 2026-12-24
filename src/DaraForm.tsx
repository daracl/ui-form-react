import type { DaraFormHandle, DaraFormProps } from './types';
import { DaraForm as CoreDaraForm } from '@daracl/form';
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { DaraFormContext } from './context';
import { createFormHandle } from './formHandle';
import { collectFormRoots, unmountRoots } from './nestedRoots';
import { getDefaultMessage } from './setDefaultOptions';

/**
 * @daracl/form(core) DaraForm 을 감싸는 React 컴포넌트.
 *
 * core 가 필드 DOM(입력/체크박스/드롭다운 ...)을 직접 그리고 관리하므로, 이 컴포넌트는 core 가
 * 소유하는 빈 `<form>` 을 만들고 core 인스턴스의 생성/해제만 담당한다. React 는 `<form>` 안에
 * 자식을 렌더링하지 않는다 (같은 부모를 React 와 core 가 함께 소유하면 안전하지 않다).
 * children 은 `<form>` 의 형제로 렌더링된다.
 *
 * - `options` 는 mount 시 한 번만 core 에 전달된다. 다시 만들려면 `key` 를 바꾼다.
 * - `options.mode` 변경은 core `changeMode()` 로 반영한다.
 */
export const DaraForm = forwardRef<DaraFormHandle, DaraFormProps>(function DaraForm(props, ref) {
  const formElement = useRef<HTMLFormElement>(null);
  const [handle] = useState(createFormHandle);
  // 콜백은 커밋된 최신 props 를 쓴다
  const latestProps = useRef(props);

  useImperativeHandle(ref, () => handle, [handle]);

  useEffect(() => {
    latestProps.current = props;
  });

  useEffect(() => {
    const { options, message, onReady } = latestProps.current;
    const instance = new CoreDaraForm(formElement.current!, options, message ?? getDefaultMessage());
    handle.attach(instance);

    const unsubscribe = handle.subscribe(() => {
      const current = handle.form;
      if (current) latestProps.current.onValuesChange?.(current.getValue(false), current);
    });
    onReady?.(instance);

    return () => {
      unsubscribe();
      try {
        latestProps.current.onBeforeDestroy?.(instance);
      } finally {
        const roots = collectFormRoots(instance);
        handle.attach(null);
        instance.destroy();
        unmountRoots(roots);
      }
    };
  }, [handle]);

  const mode = props.options.mode;
  const appliedMode = useRef(mode);
  useEffect(() => {
    if (!mode || appliedMode.current === mode) return;
    appliedMode.current = mode;
    handle.changeMode(mode);
  }, [handle, mode]);

  return (
    <div id={props.id} className={props.className} style={props.style}>
      <form ref={formElement} />
      <DaraFormContext.Provider value={handle}>{props.children}</DaraFormContext.Provider>
    </div>
  );
});
