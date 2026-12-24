import type { DaraFormHandle, FormOptions, ReactFieldHandle, ReactFieldProps } from '../src';
import { act, render } from '@testing-library/react';
import { createRef, forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { DaraForm, defineReactRenderer } from '../src';
import { flush } from './helpers';

const mounted = { count: 0 };

const Rating = forwardRef<ReactFieldHandle, ReactFieldProps<number | ''> & { max: number }>(function Rating({ field, value, onChange, max }, ref) {
  const first = useRef<HTMLButtonElement>(null);
  useImperativeHandle(ref, () => ({ focus: () => first.current?.focus() }));
  useEffect(() => {
    mounted.count += 1;
    return () => {
      mounted.count -= 1;
    };
  }, []);
  return (
    <div data-testid={`rating-${field.name}`} data-value={String(value)}>
      {Array.from({ length: max }, (_, i) => (
        <button key={i} ref={i === 0 ? first : undefined} type="button" onClick={() => onChange(i + 1)}>
          {`${field.name}-${i + 1}`}
        </button>
      ))}
    </div>
  );
});

const ratingRenderer = defineReactRenderer(Rating, (field) => ({ max: (field.rendererOptions as { max?: number })?.max ?? 3 }));

const options = (extra: Partial<FormOptions['fields'][number]> = {}): FormOptions => ({
  fields: [
    { name: 'score', label: 'Score', renderType: 'custom', renderer: ratingRenderer, rendererOptions: { max: 5 }, required: true, ...extra },
    { name: 'memo', label: 'Memo', renderType: 'text', conditional: { field: 'score', eq: 5 } },
  ],
}) as FormOptions;

function setup(opts = options()) {
  const ref = createRef<DaraFormHandle>();
  const view = render(<DaraForm ref={ref} options={opts} />);
  return { ref, view, handle: () => ref.current! };
}

describe('defineReactRenderer', () => {
  it('custom 필드에 React 컴포넌트를 마운트하고 propsFactory 값을 넘긴다', async () => {
    const { view } = setup();
    await flush();
    const el = view.getByTestId('rating-score');
    expect(el.closest('.df-field')).not.toBeNull();
    expect(el.querySelectorAll('button')).toHaveLength(5);
  });

  it('컴포넌트 onChange → core 값 · conditional · onChange 콜백에 반영된다', async () => {
    const onChange = vi.fn();
    const { view, handle } = setup(options({ onChange }));
    await flush();

    await act(async () => view.getByText('score-5').click());
    expect(handle().getFieldValue('score')).toBe(5);
    expect(view.getByTestId('rating-score').getAttribute('data-value')).toBe('5');
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ value: 5 }));
    // memo 는 score == 5 일 때만 보인다
    expect(handle().getFieldElement('memo').closest('.df-row').classList.contains('df-hidden')).toBe(false);
  });

  it('core setFieldValue 도 바뀐 값으로 conditional 을 계산한다', async () => {
    const { handle } = setup();
    await flush();
    const memoRow = () => handle().getFieldElement('memo').closest('.df-row') as Element;
    expect(memoRow().classList.contains('df-hidden')).toBe(true);
    await act(async () => handle().setFieldValue('score', 5));
    expect(memoRow().classList.contains('df-hidden')).toBe(false);
    await act(async () => handle().setFieldValue('score', 1));
    expect(memoRow().classList.contains('df-hidden')).toBe(true);
  });

  it('onChange 콜백이 false 를 돌려주면 이전 값으로 되돌린다', async () => {
    const onChange = vi.fn((info: { value: unknown }) => (info.value === 4 ? false : undefined));
    const { view, handle } = setup(options({ onChange }));
    await flush();
    await act(async () => view.getByText('score-2').click());
    await act(async () => view.getByText('score-4').click());
    expect(handle().getFieldValue('score')).toBe(2);
    expect(view.getByTestId('rating-score').getAttribute('data-value')).toBe('2');
  });

  it('core setFieldValue / resetForm 이 컴포넌트 value 로 내려간다', async () => {
    const { view, handle } = setup();
    await flush();
    await act(async () => handle().setFieldValue('score', 2));
    expect(view.getByTestId('rating-score').getAttribute('data-value')).toBe('2');

    await act(async () => handle().resetForm());
    expect(view.getByTestId('rating-score').getAttribute('data-value')).toBe('');
  });

  it('core 기본 검증(required)이 컴포넌트 값으로 동작하고 실패 시 focus 를 호출한다', async () => {
    const { view, handle } = setup();
    await flush();
    expect(handle().isValidForm()).toBe(false);
    expect(document.activeElement).toBe(view.getByText('score-1'));

    await act(async () => view.getByText('score-3').click());
    expect(handle().isValidForm()).toBe(true);
    await expect(handle().getValue(true)).resolves.toMatchObject({ score: 3 });
  });

  it('removeField 와 unmount 시 필드의 React 루트를 해제한다', async () => {
    mounted.count = 0;
    const opts = {
      fields: [
        { name: 'a', label: 'A', renderType: 'custom', renderer: ratingRenderer },
        { name: 'b', label: 'B', renderType: 'custom', renderer: ratingRenderer },
      ],
    } as FormOptions;
    const { view, handle } = setup(opts);
    await flush();
    expect(mounted.count).toBe(2);

    await act(async () => handle().removeField('a'));
    await flush();
    expect(mounted.count).toBe(1);

    view.unmount();
    await flush();
    expect(mounted.count).toBe(0);
  });

  it('tab 안의 custom 필드 루트도 unmount 시 해제한다', async () => {
    mounted.count = 0;
    const opts = {
      fields: [
        {
          name: 'tab',
          label: 'Tab',
          renderType: 'tab',
          children: [
            { label: 'tab1', children: [{ name: 't1', label: 'T1', renderType: 'custom', renderer: ratingRenderer }] },
            { label: 'tab2', children: [{ name: 't2', label: 'T2', renderType: 'custom', renderer: ratingRenderer }] },
          ],
        },
      ],
    } as FormOptions;
    const { view } = setup(opts);
    await flush();
    expect(mounted.count).toBe(2);

    view.unmount();
    await flush();
    expect(mounted.count).toBe(0);
  });
});
