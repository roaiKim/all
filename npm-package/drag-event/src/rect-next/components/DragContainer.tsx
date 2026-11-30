/**
 * [rect-next 改动]
 * 1. 增加 shouldWholeContain，支持“完全包含 / 有重叠即可”两种命中模式。
 * 2. 增加 allowMoveOutside，控制容器内 item move 时是否允许拖出容器。
 * 3. 首渲染就提供带 containerId 的 context，修复 DragItem 被误判为 copy 的时序问题。
 * 4. 新增 contentRef：用实际定位父级（padding box）作为坐标原点，避免 border/包裹层造成偏移。
 * 5. 容器注册/清理补上 dragAgent 依赖，并去掉未使用的 DragEventManager 引用。
 */
import { createContext, PropsWithChildren, useContext, useEffect, useRef, useState } from "react";
import classNames from "classnames";
import { v4 } from "uuid";
import { DragAgentContext } from "./DragContext";
import type { DragContainerState } from "../event/agent";

export interface DragContainerProps {
    id?: string;
    className?: string;
    style?: React.CSSProperties;
    /**
     * [rect-next 改动] 容器命中模式
     * true: 拖拽元素必须完全在容器内；false: 与容器有重叠即可
     */
    shouldWholeContain?: boolean;
    /**
     * [rect-next 改动] 容器内 item move 时是否允许拖出容器
     * false: 实时位置限制在容器内；true: 可以拖到容器外
     * DragItem 上也可以单独覆盖
     */
    allowMoveOutside?: boolean;
    /**
     * [rect-next 改动] 实际承载 item 的内容元素
     * 不传时用容器自身；建议指向 item 的 offsetParent，坐标/边界会更准
     */
    contentRef?: React.RefObject<HTMLElement | null>;
}

export const DragContainerContext = createContext<DragContainerState | null>(null);

export function DragContainer(props: PropsWithChildren<DragContainerProps>) {
    const { className, style, id, shouldWholeContain, allowMoveOutside, contentRef } = props;
    const containerRef = useRef<HTMLDivElement | null>(null);
    const dragAgent = useContext(DragAgentContext);
    const containerIdRef = useRef(id || v4());
    // [rect-next 改动] 首渲染就提供稳定 containerId，DragItem 才能正确判断 move / copy
    const [dragContainer, setDragContainer] = useState<DragContainerState>(() => ({
        _uid: containerIdRef.current,
        // element 先占位为 null，effect 里拿到真实 DOM 后再更新
        element: null,
        width: 0,
        height: 0,
        x: 0,
        y: 0,
        shouldWholeContain,
        allowMoveOutside,
    }));

    useEffect(() => {
        // [rect-next 改动] 有 contentRef 时以内容元素为坐标原点，和 item 的 offsetParent 对齐
        const coordinateElement = contentRef?.current ?? containerRef.current;
        if (coordinateElement && dragAgent) {
            const dragTargetRect = coordinateElement.getBoundingClientRect();
            // 用 content box（padding box）尺寸，避免 border 被算进可移动区域
            const width = coordinateElement.clientWidth;
            const height = coordinateElement.clientHeight;
            const x = dragTargetRect.x + coordinateElement.clientLeft + window.pageXOffset;
            const y = dragTargetRect.y + coordinateElement.clientTop + window.pageYOffset;
            // [rect-next 改动] 注册时带上 shouldWholeContain，validateWhole 会按容器读取
            const nextContainer: DragContainerState = {
                _uid: containerIdRef.current,
                element: coordinateElement,
                width,
                height,
                x,
                y,
                shouldWholeContain,
                allowMoveOutside,
            };
            setDragContainer(nextContainer);
            dragAgent.pushDragContainer(nextContainer);
        }
        return () => {
            dragAgent?.deleteDragContainer(containerIdRef.current);
        };
        // [rect-next 改动] 依赖补全；shouldWholeContain / allowMoveOutside 变化时重新注册容器
    }, [containerRef, contentRef, dragAgent, shouldWholeContain, allowMoveOutside]);

    if (!dragAgent) {
        console.error("DragContainer 组件需要包裹在 DragContext");
        return props.children;
    }

    return (
        <DragContainerContext value={dragContainer}>
            <div className={classNames("rosen-container", className)} style={style} ref={containerRef}>
                {props.children}
            </div>
        </DragContainerContext>
    );
}
