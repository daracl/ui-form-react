import type { Root } from 'react-dom/client';
import type { CoreDaraForm } from './types';

/** defineReactRenderer 가 core Renderer 인스턴스(this)에 남기는 키 */
export const REACT_ROOT_KEY = '__daraReactRoot';

type FieldInfoLike = {
  $key?: string;
  $instance?: Record<string, any>;
  $tabForm?: CoreDaraForm;
  children?: FieldInfoLike[];
};

function rootOf(fieldInfo: FieldInfoLike | undefined): Root | undefined {
  return fieldInfo?.$instance?.[REACT_ROOT_KEY] as Root | undefined;
}

/**
 * 폼(탭 안에 중첩된 폼 포함)의 custom 필드에 마운트된 React 루트를 모두 모은다.
 *
 * core 는 custom renderer 의 unmount 훅이 없고 destroy() 도 DOM 만 지우므로 wrapper 가 직접 걷는다.
 * grid 타입 내부의 자식 폼은 core 가 노출하지 않아 다루지 못한다 (core 의 한계).
 * @param instance core DaraForm
 * @param roots 결과를 담을 배열
 * @returns 모은 루트 목록
 */
export function collectFormRoots(instance: CoreDaraForm, roots: Root[] = []): Root[] {
  const allFieldInfo = instance.getFieldInfoMap().getAllFieldInfo() as Record<string, FieldInfoLike>;

  Object.values(allFieldInfo).forEach((fieldInfo) => {
    const root = rootOf(fieldInfo);
    if (root) roots.push(root);
    if (fieldInfo?.$tabForm) collectFormRoots(fieldInfo.$tabForm, roots);
  });

  return roots;
}

/**
 * removeField 대상 필드와 그 하위(group 하위 필드, tab 패널 안의 폼)의 React 루트를 모은다.
 * core removeField() 가 같은 fieldInfoMap 에 등록된 하위 필드를 함께 지우므로 같은 기준으로 순회한다.
 * @param instance core DaraForm
 * @param fieldInfo 제거할 필드 정보
 * @param roots 결과를 담을 배열
 * @returns 모은 루트 목록
 */
export function collectFieldRoots(instance: CoreDaraForm, fieldInfo: unknown, roots: Root[] = []): Root[] {
  const info = fieldInfo as FieldInfoLike;
  const root = rootOf(info);
  if (root) roots.push(root);
  if (info?.$tabForm) collectFormRoots(info.$tabForm, roots);

  const fieldInfoMap = instance.getFieldInfoMap();
  (info?.children ?? []).forEach((child) => {
    if (child?.$key && fieldInfoMap.get(child.$key) === (child as unknown)) {
      collectFieldRoots(instance, child, roots);
    }
  });

  return roots;
}

/**
 * React 루트를 해제한다.
 * effect 정리 단계처럼 React 가 렌더링/커밋 중일 때 동기로 unmount 하면 경고가 나므로 마이크로태스크로 미룬다.
 * @param roots 해제할 루트 목록
 */
export function unmountRoots(roots: Root[]): void {
  if (roots.length < 1) return;
  queueMicrotask(() => roots.forEach((root) => root.unmount()));
}
