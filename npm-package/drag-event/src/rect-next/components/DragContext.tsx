/**
 * [rect-next 改动]
 * 1. 增加 items / onChange：由 DragContext 在 drop 时算出 nextItems，再交回业务。
 * 2. onChange 只负责接收完整的新数组；onDragEnd 只保留生命周期/埋点。
 * 3. onDragEnd 不再直接通过 Register 订阅，避免业务回调里再写增删改。
 */
import { createContext, PropsWithChildren, useCallback, useEffect, useMemo, useRef, useState } from "react";
import classNames from "classnames";
import { DragAgent, DragAgentProps, EventState } from "../event/agent";
import { applyDrop, type DragItemState } from "../event/apply-drop";
import { Register, Unregister } from "../event/register";
import "./index.less";

export interface DragContextProps extends DragAgentProps {
    /** 当前 items，受控数据源 */
    items?: DragItemState[];
    /** drop 后由库算出 nextItems，业务只需要把结果写回 React state */
    onChange?: (items: DragItemState[]) => void;
}

export const DragAgentContext = createContext<DragAgent | null>(null);

export function DragContext(props: PropsWithChildren<DragContextProps>) {
    const dragAgent = useMemo(() => new DragAgent(props || {}), []);

    // [rect-next 改动] 用 ref 保存最新 items / props，避免 onDragEnd 闭包拿到旧值
    const itemsRef = useRef<DragItemState[]>(props.items || []);
    itemsRef.current = props.items || [];
    const propsRef = useRef(props);
    propsRef.current = props;

    const [dragTemplateState, setDragTemplateState] = useState<EventState["state"]>(null);

    const draging = useCallback((state: EventState) => {
        if (state.state.mode === "drag") {
            if (state.changeType === "end") {
                setDragTemplateState(null);
            } else {
                setDragTemplateState(state.state);
            }
        }
    }, []);

    // [rect-next 改动] 统一在这里算 nextItems：消费方不再判断 mode / wraps
    const handleDragEnd = useCallback((event: EventState) => {
        const currentItems = itemsRef.current;
        const nextItems = applyDrop(currentItems, event);

        if (nextItems !== currentItems) {
            // 同步更新 ref，保证连续拖拽时读到最新数据
            itemsRef.current = nextItems;
            propsRef.current.onChange?.(nextItems);
        }

        // onDragEnd 只负责生命周期/埋点，不参与数据更新
        propsRef.current.onDragEnd?.(event);
    }, []);

    useEffect(() => {
        if (!dragAgent) return;

        // [rect-next 改动] 不让 Register 直接订阅 onDragEnd，改由 handleDragEnd 统一处理
        const listenerProps = { ...props, onDragEnd: undefined as DragContextProps["onDragEnd"] };
        Register(dragAgent, listenerProps);
        dragAgent.subscribe("onDragEnd", handleDragEnd);
        dragAgent.subscribe("onStateChange", draging);

        return () => {
            Unregister(dragAgent, listenerProps);
            dragAgent.unsubscribe("onDragEnd", handleDragEnd);
            dragAgent.unsubscribe("onStateChange", draging);
        };
    }, [dragAgent, handleDragEnd, draging]);

    return (
        <DragAgentContext.Provider value={dragAgent}>
            {props.children}
            {dragTemplateState?.mode == "drag" && (
                <div
                    className={classNames("rosen-template-html", { active: dragTemplateState?._uid })}
                    style={{
                        width: dragTemplateState.width,
                        height: dragTemplateState.height,
                        top: dragTemplateState.y,
                        left: dragTemplateState.x,
                    }}
                ></div>
            )}
        </DragAgentContext.Provider>
    );
}
