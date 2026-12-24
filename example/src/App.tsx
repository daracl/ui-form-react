import type { FormMode, FormOptions } from '@daracl/form-react';
import { DaraForm, defineReactRenderer, useDaraField, useDaraForm, useDaraFormValues } from '@daracl/form-react';
import { useState } from 'react';
import { RatingField } from './RatingField';

const ratingRenderer = defineReactRenderer(RatingField, (field) => ({ max: (field.rendererOptions as { max?: number } | undefined)?.max ?? 5 }));

// options 는 mount 시 한 번만 core 에 전달되므로 컴포넌트 밖에 둔다
const options: FormOptions = {
  fields: [
    { name: 'uid', label: '아이디', renderType: 'text', required: true, rule: { minLength: 3 } },
    { name: 'password', label: '비밀번호', renderType: 'password', required: true },
    {
      name: 'type',
      label: '구분',
      renderType: 'dropdown',
      listItem: {
        list: [
          { label: '개인', value: 'person' },
          { label: '회사', value: 'company' },
        ],
      },
    },
    { name: 'company', label: '회사명', renderType: 'text', required: true, conditional: { field: 'type', eq: 'company' } },
    { name: 'score', label: '만족도', renderType: 'custom', renderer: ratingRenderer, rendererOptions: { max: 5 }, required: true },
    {
      name: 'hobby',
      label: '취미',
      renderType: 'checkbox',
      listItem: {
        list: [
          { label: '독서', value: 'book' },
          { label: '운동', value: 'sport' },
        ],
      },
    },
    { name: 'memo', label: '메모', renderType: 'textarea', rendererOptions: { rows: 3 } },
  ],
} as FormOptions;

// <DaraForm> 하위에서 useDaraField 로 필드 하나를 연결하는 예제
function UidStatus() {
  const uid = useDaraField<string>('uid');
  return (
    <div className="example-panel" data-testid="uid-status">
      {`uid: ${uid.value || '(없음)'} / 오류: ${uid.error ?? '없음'}`}
      <button type="button" style={{ marginLeft: 8 }} onClick={() => uid.setValue('react-user')}>
        uid 채우기
      </button>
    </div>
  );
}

export function App() {
  const formRef = useDaraForm();
  const values = useDaraFormValues(formRef);
  const [mode, setMode] = useState<FormMode>('new');
  const [result, setResult] = useState('');

  const submit = async () => {
    try {
      const data = await formRef.current!.getValue(true);
      setResult(`검증 성공\n${JSON.stringify(data, null, 2)}`);
    } catch (error) {
      setResult(`검증 실패: ${(error as Error).message}`);
    }
  };

  return (
    <div className="example">
      <h1>@daracl/form-react</h1>
      <div className="example-toolbar">
        <button type="button" onClick={submit}>저장(검증)</button>
        <button type="button" onClick={() => formRef.current?.resetForm()}>초기화</button>
        <button type="button" onClick={() => formRef.current?.setValue({ uid: 'daracl', type: 'company', company: '다라', score: 4, hobby: ['book'] })}>값 채우기</button>
        <button type="button" onClick={() => setMode(mode === 'view' ? 'modify' : 'view')}>{mode === 'view' ? '수정 모드' : '보기 모드'}</button>
      </div>
      <DaraForm ref={formRef} options={{ ...options, mode }}>
        <UidStatus />
      </DaraForm>
      <div className="example-panel" data-testid="values">{`values: ${JSON.stringify(values)}`}</div>
      {result && <div className="example-panel" data-testid="result">{result}</div>}
    </div>
  );
}
