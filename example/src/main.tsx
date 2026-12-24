import { setDefaultOptions } from '@daracl/form-react';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import '@daracl/form/dist/daracl.form.css';
import './style.css';

// 앱 전체 폼의 기본 옵션: 폼이 mount 되기 전에 한 번만 설정한다
setDefaultOptions({ style: { position: 'left-right', labelWidth: 3 } });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
