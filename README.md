# @daracl/form-react

[@daracl/form](https://github.com/daracl/ui-form) (`DaraForm`) 의 **React integration** 입니다.

DaraForm 을 React 로 다시 구현한 것이 아닙니다. Form/Field/Validation/Conditional 로직은 core 를 그대로 쓰고,
이 패키지는 다음만 담당합니다.

- core `DaraForm` 인스턴스를 React 컴포넌트 수명(mount/unmount, StrictMode 재마운트)에 연결
- core 의 값/검증/conditional 상태를 React 렌더링으로 전달 (`useSyncExternalStore`)
- `renderType: 'custom'` 필드에 React 컴포넌트를 마운트하는 어댑터

React 18.2 이상, 19 를 지원합니다.

## 설치

```sh
pnpm add @daracl/form @daracl/form-react react react-dom
```

스타일은 따로 import 합니다.

```ts
import '@daracl/form/dist/daracl.form.css';
```

## 빠른 시작

```tsx
import type { FormOptions } from '@daracl/form-react';
import { DaraForm, useDaraForm } from '@daracl/form-react';

// options 는 mount 시 한 번만 core 에 전달된다
const options: FormOptions = {
  fields: [
    { name: 'uid', label: 'ID', renderType: 'text', required: true },
    { name: 'password', label: 'Password', renderType: 'password', required: true },
  ],
};

export function LoginForm() {
  const formRef = useDaraForm();

  const save = async () => {
    const values = await formRef.current!.getValue(true); // 검증 실패 시 reject
    console.info(values);
  };

  return (
    <DaraForm ref={formRef} options={options}>
      <button type="button" onClick={save}>저장</button>
    </DaraForm>
  );
}
```

`<DaraForm>` 은 core 가 소유하는 빈 `<form>` 만 렌더링합니다. 실제 입력 DOM 은 core 가 그리며 React 는 다시 그리지 않습니다.
`children` 은 `<form>` 의 **형제**로 렌더링됩니다.

### props

| prop | 설명 |
| --- | --- |
| `options` | core `FormOptions`. **mount 시 한 번만** 전달된다. 다시 만들려면 `key` 를 바꾼다. |
| `options.mode` | `new` / `modify` / `view`. 바뀌면 core `changeMode()` 를 호출한다. |
| `message` | 검증 메시지 |
| `id`, `className`, `style` | 바깥 컨테이너 `div` 에 붙는다 (core 가 관리하는 `<form>` 에는 붙지 않는다) |
| `onReady(form)` | core 인스턴스 생성 직후 |
| `onBeforeDestroy(form)` | core 인스턴스 destroy 직전 |
| `onValuesChange(values, form)` | 값/상태 변경 시 (마이크로태스크 단위로 모아서 호출) |

### ref 핸들 (`DaraFormHandle`)

`useDaraForm()` 은 `useRef<DaraFormHandle>(null)` 입니다. 핸들은 core 메서드를 위임합니다.

| 분류 | 메서드 |
| --- | --- |
| 값 | `getValue`, `getFormDataValue`, `setValue`, `getFieldValue`, `setFieldValue`, `setFieldItems` |
| 필드 | `getField`, `getFieldElement`, `getFields`, `setFields`, `addField`, `removeField`, `setFieldDisabled`, `setFieldDescription` |
| 검증 | `isValidForm`, `validForm`, `isValidField` |
| 상태 | `resetForm`, `resetField`, `changeMode`, `conditionCheck`, `getOptions` |
| 기타 | `form` (core 인스턴스, mount 전 `null`), `subscribe(listener)`, `getVersion()` |

- `getValue(true)` / `getFormDataValue(true)` 는 검증 후 resolve 되는 `Promise` 를 반환합니다.
- mount 전이나 unmount 후에 호출해도 예외 없이 기본값(`{}`, `true`, `[]` 등)을 돌려줍니다.
- `removeField` / `setFields` / unmount 시 custom 필드에 마운트된 React 루트도 함께 해제합니다.

## 훅

```tsx
import { useDaraField, useDaraFormContext, useDaraFormValues } from '@daracl/form-react';

function UidStatus() {
  const uid = useDaraField<string>('uid'); // 가장 가까운 <DaraForm>
  return (
    <p>
      {uid.value} {uid.error && <strong>{uid.error}</strong>}
      <button type="button" onClick={() => uid.setValue('hong')}>채우기</button>
    </p>
  );
}

<DaraForm options={options}>
  <UidStatus />
</DaraForm>;
```

| 훅 | 설명 |
| --- | --- |
| `useDaraField(name, source?)` | `{ value, setValue, error, visible, revalidate, focus }` |
| `useDaraFormValues(source?)` | 폼 전체 값 (`getValue(false)`), 읽기 전용 |
| `useDaraFormContext()` | 가장 가까운 `<DaraForm>` 의 핸들 |
| `useDaraForm()` | `<DaraForm ref>` 용 ref |

- `source` 를 생략하면 가장 가까운 `<DaraForm>` 컨텍스트를 씁니다. `<DaraForm>` 을 렌더링하는 컴포넌트에서는
  `useDaraFormValues(formRef)` 처럼 ref 를 넘깁니다.
- `error` 는 core 가 **화면에 표시 중인** 검증 오류입니다. 렌더 중에 검증을 실행하지 않으므로 아직 입력하지 않은 필드에는
  오류가 없습니다. 바로 검증하려면 `revalidate()` 를 호출합니다.

## custom 필드 (defineReactRenderer)

```tsx
import type { ReactFieldHandle, ReactFieldProps } from '@daracl/form-react';
import { defineReactRenderer } from '@daracl/form-react';
import { forwardRef, useImperativeHandle, useRef } from 'react';

const Rating = forwardRef<ReactFieldHandle, ReactFieldProps<number | ''> & { max: number }>(function Rating({ value, onChange, max }, ref) {
  const first = useRef<HTMLButtonElement>(null);
  useImperativeHandle(ref, () => ({ focus: () => first.current?.focus() }));
  return (
    <div>
      {Array.from({ length: max }, (_, i) => (
        <button key={i} ref={i === 0 ? first : undefined} type="button" onClick={() => onChange(i + 1)}>
          {typeof value === 'number' && i < value ? '★' : '☆'}
        </button>
      ))}
    </div>
  );
});

const ratingRenderer = defineReactRenderer(Rating, (field) => ({ max: field.rendererOptions?.max ?? 5 }));

const options: FormOptions = {
  fields: [{ name: 'score', label: '점수', renderType: 'custom', renderer: ratingRenderer, rendererOptions: { max: 5 }, required: true }],
};
```

- 컴포넌트는 `field`, `value`, `onChange`, `form` 을 받는 **controlled** 컴포넌트입니다.
- `onChange(value)` 는 입력 이벤트와 같은 경로(core `onChange` 콜백 → conditional 재계산 → 검증 표시)를 거칩니다.
  core `onChange` 콜백이 `false` 를 돌려주면 이전 값으로 되돌아갑니다.
- 검증은 core 기본 검증(`required`, `rule`, `validator` 옵션)이 컴포넌트 값으로 동작합니다.
- ref 로 `focus()` 를 노출하면 검증 실패 시 core 가 호출합니다.
- 필드마다 독립된 React 루트로 마운트됩니다. 부모 앱의 Context 는 전달되지 않으므로 필요한 값은 `propsFactory` 로 넘깁니다.

## 파일 필드

```ts
{ name: 'files', label: '첨부', renderType: 'file', rendererOptions: { accept: ['.png', '.jpg'], multiple: false, droppable: true } }
```

- 선택 영역에 drag & drop 해서 파일을 추가할 수 있습니다(`droppable`, 기본 `true`). 드래그 중에는 영역에 `.df-file-dragover` 클래스가 붙습니다.
- 폴더와 `accept` 에 맞지 않는 파일은 제외하고, `multiple: false` 이면 첫 파일만 받습니다.
- 파일 크기는 `sizeUnit`(기본 `"mb"`)으로 표시하되 그 단위로 0.01 미만이면 더 작은 단위로 자동 표시합니다(예: 5120바이트 → `5.00 KB`).
- drag & drop 과 크기 자동 표시는 이를 지원하는 `@daracl/form` 버전에서 동작합니다.

## 전역 기본 옵션

```ts
import { setDefaultOptions } from '@daracl/form-react';

setDefaultOptions({ style: { position: 'top', labelWidth: 4 } });
```

core `DaraForm.setDefaultOptions()` 를 위임합니다. 이미 mount 된 폼에는 반영되지 않으므로 앱 진입점에서 호출합니다.
`message` 를 함께 넘기면 `message` prop 이 없는 폼에 기본으로 적용됩니다.

## 개발

```sh
pnpm install
pnpm dev          # example 실행
pnpm test         # vitest (jsdom)
pnpm typecheck
pnpm lint
pnpm build        # dist/form-react.{js,cjs} + d.ts
```

## 알려진 제약

- `@daracl/form` 의 배포 타입 선언이 내부 경로 별칭(`@/`, `@t/`)을 그대로 쓰므로, 사용하는 앱에서 `skipLibCheck: true` 이거나
  `tsconfig` 의 `paths` 로 맞춰야 타입 오류가 나지 않습니다 (이 저장소의 `tsconfig.json` 참고).
- `renderType: 'grid'` 내부 자식 폼은 core 가 노출하지 않아 그 안의 custom React 루트는 자동 해제되지 않습니다.

## License

MIT
