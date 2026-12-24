import type { ReactFieldHandle, ReactFieldProps } from '@daracl/form-react';
import { forwardRef, useImperativeHandle, useRef } from 'react';

type RatingProps = ReactFieldProps<number | ''> & { max: number };

// renderType: 'custom' 필드에 마운트되는 React 컴포넌트 예제
export const RatingField = forwardRef<ReactFieldHandle, RatingProps>(function RatingField({ field, value, onChange, max }, ref) {
  const first = useRef<HTMLButtonElement>(null);
  useImperativeHandle(ref, () => ({ focus: () => first.current?.focus() }));

  return (
    <div className="rating" role="radiogroup" aria-label={field.label}>
      {Array.from({ length: max }, (_, i) => (
        <button
          key={i}
          ref={i === 0 ? first : undefined}
          type="button"
          className={`rating-star${typeof value === 'number' && i < value ? ' is-on' : ''}`}
          aria-label={`${i + 1}점`}
          onClick={() => onChange(i + 1)}
        >
          ★
        </button>
      ))}
    </div>
  );
});
