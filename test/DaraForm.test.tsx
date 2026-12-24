import type { DaraFormHandle, FormOptions } from '../src';
import { act, render } from '@testing-library/react';
import { createRef, StrictMode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { DaraForm } from '../src';
import { flush, typeInto } from './helpers';

const baseOptions = (): FormOptions => ({
  fields: [
    { name: 'uid', label: 'ID', renderType: 'text', required: true },
    { name: 'agree', label: 'Agree', renderType: 'checkbox' },
  ],
}) as FormOptions;

function setup(options: FormOptions = baseOptions(), extra: Partial<Parameters<typeof DaraForm>[0]> = {}) {
  const ref = createRef<DaraFormHandle>();
  const view = render(<DaraForm ref={ref} options={options} {...extra} />);
  return { ref, view, handle: () => ref.current! };
}

describe('<DaraForm>', () => {
  it('mount 시 core 가 실제 필드 DOM 을 만들고 unmount 시 destroy 한다', () => {
    const { ref, view } = setup();
    expect(view.container.querySelector('input[name="df_uid"]')).not.toBeNull();
    expect(view.container.querySelector('input[name="df_agree"]')).not.toBeNull();
    expect(ref.current!.form).not.toBeNull();

    const handle = ref.current!;
    view.unmount();
    expect(handle.form).toBeNull();
  });

  it('StrictMode 재마운트에서도 인스턴스가 하나만 살아 있다', () => {
    const ready = vi.fn();
    const destroy = vi.fn();
    const ref = createRef<DaraFormHandle>();
    const view = render(
      <StrictMode>
        <DaraForm ref={ref} options={baseOptions()} onReady={ready} onBeforeDestroy={destroy} />
      </StrictMode>,
    );
    expect(ready).toHaveBeenCalledTimes(2);
    expect(destroy).toHaveBeenCalledTimes(1);
    expect(view.container.querySelectorAll('input[name="df_uid"]')).toHaveLength(1);

    view.unmount();
    expect(destroy).toHaveBeenCalledTimes(2);
  });

  it('사용자 입력(core → React)이 onValuesChange 로 전달된다', async () => {
    const onValuesChange = vi.fn();
    const { view } = setup(baseOptions(), { onValuesChange });
    await flush();
    onValuesChange.mockClear();

    await typeInto(view.container.querySelector('input[name="df_uid"]')!, 'hong');

    expect(onValuesChange).toHaveBeenCalledTimes(1);
    expect(onValuesChange.mock.calls[0][0].uid).toBe('hong');
  });

  it('setFieldValue(React → core)가 실제 input 값을 바꾼다', () => {
    const { view, handle } = setup();
    act(() => handle().setFieldValue('uid', 'react-set'));
    expect(view.container.querySelector<HTMLInputElement>('input[name="df_uid"]')!.value).toBe('react-set');
    expect(handle().getValue().uid).toBe('react-set');
  });

  it('required 필드 검증과 getValue(true) Promise', async () => {
    const { handle } = setup();
    expect(handle().isValidForm()).toBe(false);
    await expect(handle().getValue(true)).rejects.toBeInstanceOf(Error);

    act(() => handle().setFieldValue('uid', 'hong'));
    expect(handle().isValidForm()).toBe(true);
    await expect(handle().getValue(true)).resolves.toMatchObject({ uid: 'hong' });
  });

  it('options.mode 변경을 core changeMode 로 반영한다', () => {
    const ref = createRef<DaraFormHandle>();
    const view = render(<DaraForm ref={ref} options={{ ...baseOptions(), mode: 'new' }} />);
    const formEl = view.container.querySelector('form')!;
    const form = ref.current!.form;
    expect(formEl.getAttribute('data-df-mode')).toBe('new');

    view.rerender(<DaraForm ref={ref} options={{ ...baseOptions(), mode: 'view' }} />);
    expect(formEl.getAttribute('data-df-mode')).toBe('view');
    // options 객체가 바뀌어도 인스턴스는 다시 만들지 않는다
    expect(ref.current!.form).toBe(form);

    act(() => ref.current!.changeMode('modify'));
    expect(formEl.getAttribute('data-df-mode')).toBe('modify');
  });

  it('key 를 바꾸면 인스턴스를 다시 만든다', () => {
    const ref = createRef<DaraFormHandle>();
    const view = render(<DaraForm key="a" ref={ref} options={baseOptions()} />);
    const first = ref.current!.form;
    view.rerender(<DaraForm key="b" ref={ref} options={baseOptions()} />);
    expect(ref.current!.form).not.toBe(first);
    expect(view.container.querySelectorAll('input[name="df_uid"]')).toHaveLength(1);
  });

  it('className / style / id 는 바깥 컨테이너에 붙고 children 은 form 의 형제로 렌더링된다', () => {
    const view = render(
      <DaraForm options={baseOptions()} id="wrap" className="my-form" style={{ width: 300 }}>
        <button type="button">저장</button>
      </DaraForm>,
    );
    const wrap = view.container.querySelector('#wrap')!;
    expect(wrap.classList.contains('my-form')).toBe(true);
    expect((wrap as HTMLElement).style.width).toBe('300px');
    expect(wrap.querySelector('form')!.contains(view.getByText('저장'))).toBe(false);
  });

  it('setFieldDisabled / setFieldItems / resetForm 을 위임한다', () => {
    const { view, handle } = setup({
      fields: [
        { name: 'uid', label: 'ID', renderType: 'text', defaultValue: 'init' },
        { name: 'type', label: 'Type', renderType: 'dropdown', listItem: { list: [{ label: 'A', value: 'a' }] } },
      ],
    } as FormOptions);

    act(() => handle().setFieldDisabled('uid', true));
    expect(view.container.querySelector('input[name="df_uid"]')!.hasAttribute('disabled')).toBe(true);

    act(() => {
      handle().setFieldItems('type', [
        { label: 'B', value: 'b' },
        { label: 'C', value: 'c' },
      ]);
    });
    const options = [...view.container.querySelectorAll('select[name="df_type"] option')].map((o) => (o as HTMLOptionElement).value);
    expect(options).toEqual(expect.arrayContaining(['b', 'c']));
    expect(options).not.toContain('a');

    act(() => handle().setFieldValue('uid', 'changed'));
    act(() => handle().resetForm());
    expect(handle().getFieldValue('uid')).toBe('init');
  });

  it('addField / removeField 후 DOM 과 값에 반영된다', () => {
    const { view, handle } = setup();
    act(() => handle().addField({ name: 'nick', label: 'Nick', renderType: 'text' }));
    expect(view.container.querySelector('input[name="df_nick"]')).not.toBeNull();
    expect('nick' in handle().getValue()).toBe(true);

    act(() => handle().removeField('nick'));
    expect(view.container.querySelector('input[name="df_nick"]')).toBeNull();
    expect(handle().getField('nick')).toBeUndefined();
    expect('nick' in handle().getValue()).toBe(false);
  });

  it('conditional 필드는 조건 값에 따라 숨겨지고 검증에서 빠진다', () => {
    const { handle } = setup({
      fields: [
        { name: 'type', label: 'Type', renderType: 'dropdown', listItem: { list: [{ label: 'A', value: 'a' }, { label: 'B', value: 'b' }] } },
        { name: 'extra', label: 'Extra', renderType: 'text', required: true, conditional: { field: 'type', eq: 'b' } },
      ],
    } as FormOptions);

    const row = () => handle().getFieldElement('extra').closest('.df-row') as Element;
    act(() => handle().setFieldValue('type', 'a'));
    expect(row().classList.contains('df-hidden')).toBe(true);
    expect(handle().isValidForm()).toBe(true);

    act(() => handle().setFieldValue('type', 'b'));
    expect(row().classList.contains('df-hidden')).toBe(false);
    expect(handle().isValidForm()).toBe(false);
  });

  it('rendererOptions 가 core renderer 에 전달된다', () => {
    const { view } = setup({ fields: [{ name: 'memo', label: 'Memo', renderType: 'textarea', rendererOptions: { rows: 7 } }] } as FormOptions);
    expect(view.container.querySelector('textarea')!.getAttribute('rows')).toBe('7');
  });

  it('mount 전 / unmount 후 핸들 호출은 예외 없이 기본값을 돌려준다', () => {
    const { ref, view } = setup();
    const handle = ref.current!;
    view.unmount();
    expect(handle.getValue()).toEqual({});
    expect(handle.isValidForm()).toBe(true);
    expect(handle.getFields()).toEqual([]);
    expect(() => handle.setFieldValue('uid', 'x')).not.toThrow();
  });
});
