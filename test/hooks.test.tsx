import type { FormOptions } from '../src';
import { act, render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DaraForm, useDaraField, useDaraForm, useDaraFormContext, useDaraFormValues } from '../src';
import { flush, typeInto } from './helpers';

const options = (): FormOptions => ({
  fields: [
    { name: 'uid', label: 'ID', renderType: 'text', required: true },
    { name: 'type', label: 'Type', renderType: 'dropdown', listItem: { list: [{ label: 'A', value: 'a' }, { label: 'B', value: 'b' }] } },
    { name: 'extra', label: 'Extra', renderType: 'text', conditional: { field: 'type', eq: 'b' } },
  ],
}) as FormOptions;

function UidField() {
  const uid = useDaraField<string>('uid');
  const extra = useDaraField<string>('extra');
  return (
    <div>
      <span data-testid="uid-value">{uid.value ?? ''}</span>
      <span data-testid="uid-error">{uid.error ?? ''}</span>
      <span data-testid="extra-visible">{String(extra.visible)}</span>
      <button type="button" onClick={() => uid.setValue('from-react')}>set</button>
      <button type="button" onClick={() => uid.revalidate()}>revalidate</button>
    </div>
  );
}

describe('hooks', () => {
  it('useDaraField: core 값/노출 여부를 읽고 setValue 로 core 를 바꾼다', async () => {
    const view = render(
      <DaraForm options={options()}>
        <UidField />
      </DaraForm>,
    );
    await flush();
    const input = view.container.querySelector<HTMLInputElement>('input[name="df_uid"]')!;

    await typeInto(input, 'hong');
    expect(view.getByTestId('uid-value').textContent).toBe('hong');

    await act(async () => view.getByText('set').click());
    expect(input.value).toBe('from-react');
    expect(view.getByTestId('uid-value').textContent).toBe('from-react');

    // conditional: type=b 일 때만 extra 가 보인다
    expect(view.getByTestId('extra-visible').textContent).toBe('false');
    const select = view.container.querySelector<HTMLSelectElement>('select[name="df_type"]')!;
    await act(async () => {
      select.value = 'b';
      select.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(view.getByTestId('extra-visible').textContent).toBe('true');
  });

  it('useDaraField: 검증하기 전에는 오류가 없고, 입력을 지우면 core 가 표시한 오류를 읽는다', async () => {
    const view = render(
      <DaraForm options={options()}>
        <UidField />
      </DaraForm>,
    );
    await flush();
    expect(view.getByTestId('uid-error').textContent).toBe('');

    const input = view.container.querySelector<HTMLInputElement>('input[name="df_uid"]')!;
    await typeInto(input, 'a');
    await typeInto(input, '');
    expect(view.getByTestId('uid-error').textContent).not.toBe('');

    await typeInto(input, 'ok');
    expect(view.getByTestId('uid-error').textContent).toBe('');
  });

  it('useDaraField: revalidate 는 core 검증을 실행하고 결과를 반영한다', async () => {
    const view = render(
      <DaraForm options={options()}>
        <UidField />
      </DaraForm>,
    );
    await flush();
    await act(async () => view.getByText('revalidate').click());
    expect(view.getByTestId('uid-error').textContent).not.toBe('');
  });

  it('useDaraFormValues + useDaraForm ref: 같은 컴포넌트에서 ref 로 폼을 지정할 수 있다', async () => {
    function Page() {
      const formRef = useDaraForm();
      const values = useDaraFormValues<{ uid?: string }>(formRef);
      return (
        <>
          <DaraForm ref={formRef} options={options()} />
          <span data-testid="values">{values.uid ?? '-'}</span>
          <button type="button" onClick={() => formRef.current?.setValue({ uid: 'set-all' })}>fill</button>
        </>
      );
    }
    const view = render(<Page />);
    await flush();
    expect(view.getByTestId('values').textContent).toBe('');

    await typeInto(view.container.querySelector<HTMLInputElement>('input[name="df_uid"]')!, 'typed');
    expect(view.getByTestId('values').textContent).toBe('typed');

    await act(async () => view.getByText('fill').click());
    expect(view.getByTestId('values').textContent).toBe('set-all');
  });

  it('useDaraFormContext: <DaraForm> 밖에서는 오류를 던진다', () => {
    function Outside() {
      useDaraFormContext();
      return null;
    }
    const spy = console.error;
    console.error = () => {};
    try {
      expect(() => render(<Outside />)).toThrow(/inside a <DaraForm>/);
    } finally {
      console.error = spy;
    }
  });

  it('useDaraFormContext: 하위에서 핸들과 core 인스턴스를 얻는다', async () => {
    let captured: ReturnType<typeof useDaraFormContext> | null = null;
    function Child() {
      captured = useDaraFormContext();
      useDaraFormValues();
      return null;
    }
    render(
      <DaraForm options={options()}>
        <Child />
      </DaraForm>,
    );
    await flush();
    expect(captured!.form).not.toBeNull();
    expect(captured!.getFieldValue('uid')).toBe('');
  });
});
