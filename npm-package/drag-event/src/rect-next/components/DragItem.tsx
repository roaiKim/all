/**
 * [rect-next 改动]
 * 1. DragState.x/y 按 mode 区分：drag 用 page，move 用来源容器局部坐标。
 * 2. 用稳定的 containerId 判断 move/copy，修复首渲染 container 为 null 的时序问题。
 * 3. onMouseDown 把来源容器传给 DragEventManagement，由它直接产出 move 的局部坐标。
 * 4. 移除未使用的 DragEventManager，并把 dragAgent 空值判断移到所有 hooks 之后。
 * 5. 增加 allowMoveOutside：false 时实时位置限制在容器内，true 时允许拖出容器。
 */
import { PropsWithChildren, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import classNames from "classnames";
import { v4 } from "uuid";
import { DragContainerContext } from "./DragContainer";
import { DragAgentContext } from "./DragContext";
import { EventState, initialDragState } from "../event/agent";
import type { DragState } from "../event/drag";

export interface DragItemProps {
    id?: string;
    className?: string;
    style?: Omit<React.CSSProperties, "width" | "height" | "top" | "left" | "bottom" | "right" | "position">;
    /**
     * @description drag:copy; move:move
     */
    mode?: "drag" | "move";
    width?: number;
    height?: number;
    x?: number;
    y?: number;
    /**
     * [rect-next 改动] 内部 move 时是否允许拖出容器
     * false: 实时位置限制在容器内；true: 可以拖到容器外
     * 不传时使用 DragContainer 的 allowMoveOutside
     */
    allowMoveOutside?: boolean;
}

export function DragItem(props: PropsWithChildren<DragItemProps>) {
    const { className, style, id, mode, width, height, x, y, allowMoveOutside: allowMoveOutsideProp } = props;
    const dragItemId = useMemo(() => id || v4(), [id]);
    const ref = useRef<HTMLDivElement | null>(null);
    const dragAgent = useContext(DragAgentContext);
    const container = useContext(DragContainerContext);
    // [rect-next 改动] DragContainer 首渲染就提供 containerId，这里不用等 element 就绪
    const containerId = container?._uid;
    const containerElement = container?.element;
    // [rect-next 改动] item 级别优先，其次容器默认，最后 false
    const allowMoveOutside = allowMoveOutsideProp ?? container?.allowMoveOutside ?? false;

    // [rect-next 改动] 用 containerId 判断 move，避免首渲染 container 为 null 时误判成 copy
    const dragMode = useRef<"drag" | "move">(mode || (containerId ? "move" : "drag"));

    const [state, setState] = useState<DragState>(initialDragState(dragItemId, dragMode.current, containerId, allowMoveOutside));

    useEffect(() => {
        if (!dragAgent) return;
        dragAgent.pushDragTargetState(initialDragState(dragItemId, dragMode.current, containerId, allowMoveOutside));
        return () => {
            dragAgent.deleteDragTargetState(dragItemId);
        };
    }, [dragAgent, dragItemId, containerId, allowMoveOutside]);

    const onMouseDown = (event: React.MouseEvent) => {
        // [rect-next 改动] move 把来源容器传给 DragEventManagement，由它直接产出局部坐标
        dragAgent?.dragStart(event, dragItemId, dragMode.current === "move" ? containerElement : undefined);
    };

    const dragMove = useCallback(
        (eventState: EventState) => {
            if (eventState.state.mode !== "move") return;
            if (eventState.state?._uid !== dragItemId) return;

            // [rect-next 改动] move 的 state.x/y 已经是来源容器局部坐标，不再做 page 转换
            let localX = eventState.state.x;
            let localY = eventState.state.y;

            // [rect-next 改动] allowMoveOutside=false 时把实时位置限制在容器内
            if (!allowMoveOutside && containerElement) {
                const maxX = Math.max(0, containerElement.clientWidth - eventState.state.width);
                const maxY = Math.max(0, containerElement.clientHeight - eventState.state.height);
                localX = Math.min(Math.max(localX, 0), maxX);
                localY = Math.min(Math.max(localY, 0), maxY);
            }

            setState({ ...eventState.state, x: localX, y: localY });
        },
        [allowMoveOutside, dragItemId, containerElement]
    );

    useEffect(() => {
        if (!dragAgent || dragMode.current !== "move") return;
        dragAgent.subscribe("onStateChange", dragMove);
        return () => {
            dragAgent.unsubscribe("onStateChange", dragMove);
        };
    }, [dragAgent, dragMode, dragMove]);

    useEffect(() => {
        setState((prevState) => ({ ...prevState, width, height, y, x }));
    }, [width, height, x, y]);

    // [rect-next 改动] 空值判断放到所有 hooks 之后，避免条件调用 hooks
    if (!dragAgent) {
        console.error("DragItem 组件需要包裹在 DragContext");
        return props.children;
    }

    return (
        <div
            className={classNames("rosen-item", className, {
                "is-draging": dragMode.current === "drag" && state.draging,
                "is-move": dragMode.current === "move",
            })}
            style={{
                ...style,
                width: state.width,
                height: state.height,
                top: state.y,
                left: state.x,
            }}
            ref={ref}
            onMouseDown={onMouseDown}
        >
            {props.children}
        </div>
    );
}
