/**
 * [rect-next 改动]
 * 1. 增加 shouldWholeContain：全局默认 + DragContainer 单独覆盖。
 * 2. validateWhole 支持两种命中模式，并统一转成 page 坐标交给 stateByContainer。
 * 3. dragStart 接收来源容器，move 的坐标由 DragEventManagement 直接产出局部坐标。
 * 4. 删除 window.__Drag_Agent__ 调试全局。
 */
import { DragEventManagement, DragState, DragTargetMoveType } from "./drag";
import { ListenerAgent, ListenerHolder } from "./listener";
import { PositionManager } from "../utils/position-manager";

export interface DragTargetState extends DragState {
    _uid: string;
}

export interface DragContainerState {
    _uid: string;
    x: number;
    y: number;
    width: number;
    height: number;
    element: HTMLElement;
    /** [rect-next 改动] 该容器的命中模式，覆盖 DragAgent 的默认值 */
    shouldWholeContain?: boolean;
    /** [rect-next 改动] 容器内 item move 时是否允许拖出容器 */
    allowMoveOutside?: boolean;
}

export interface WrapState {
    wrap: string;
    offsetX: number;
    offsetY: number;
}

type StateChangeType = "start" | "moving" | "end";

export interface EventState {
    state: DragState;
    changeType?: StateChangeType;
    wraps: WrapState[];
    currentTarget: HTMLElement;
    /** [rect-next 改动] 来源容器；外部拖入时为 null */
    sourceContainer?: DragContainerState | null;
}

export enum ListenerType {
    onDragStart = "onDragStart",
    onDragMoving = "onDragMoving",
    onDragEnd = "onDragEnd",
    onResizeStart = "onResizeStart",
    onResizing = "onResizing",
    onResizeEnd = "onResizeEnd",
    onStateChange = "onStateChange",
}

type ListenerEvent = Partial<Record<ListenerType, (state: EventState) => void>>;

export interface DragAgentProps extends ListenerEvent {
    dragDirection?: "x" | "y" | "all";
    resizeDirection?: "x" | "y" | "all";
    /**
     * [rect-next 改动] 默认的容器命中模式
     * true: 必须完全在容器内；false: 与容器有重叠即可
     * 可被 DragContainer 的 shouldWholeContain 单独覆盖
     */
    shouldWholeContain?: boolean;
}

export function initialDragState(uid: string, mode: DragTargetMoveType, containerId: string, allowMoveOutside = false) {
    return {
        _uid: uid || "",
        x: 0,
        y: 0,
        width: 0,
        height: 0,
        draging: false,
        moving: false,
        containerId,
        allowMoveOutside,
        mode,
    };
}

export class DragAgent {
    dragTargetState: Map<string, DragTargetState> = new Map([]);
    dragContainer: Map<string, DragContainerState> = new Map([]);
    activeStateId: string = "";
    currentTarget: HTMLElement;
    dragEventManagement: DragEventManagement;
    listenerAgent: ListenerAgent;
    // [rect-next 改动] 保存 props，validateWhole 才能读到全局 shouldWholeContain
    options: DragAgentProps;
    constructor(props: DragAgentProps) {
        this.dragEventManagement = new DragEventManagement({});
        this.listenerAgent = new ListenerAgent({ listenersType: Object.values(ListenerType) });

        this.registerEvent(props || {});
    }

    pushDragTargetState(state: DragTargetState | DragTargetState[]) {
        if (Array.isArray(state)) {
            state.forEach((state) => {
                this.dragTargetState.set(state._uid, state);
            });
        } else {
            this.dragTargetState.set(state._uid, state);
        }
    }

    deleteDragTargetState(state: string | string[] | DragTargetState | DragTargetState[]) {
        if (typeof state === "string") {
            this.dragTargetState.delete(state);
        } else if (Array.isArray(state)) {
            state.forEach((state) => {
                if (typeof state === "string") {
                    this.dragTargetState.delete(state);
                } else {
                    this.dragTargetState.delete(state._uid);
                }
            });
        } else {
            this.dragTargetState.delete(state._uid);
        }
    }

    updateDragTargetState(state: DragTargetState | DragTargetState[]) {
        if (Array.isArray(state)) {
            state.forEach((state) => {
                this.dragTargetState.set(state._uid, state);
            });
        } else {
            this.dragTargetState.set(state._uid, state);
        }
    }

    getDragTargetState(uid: string) {
        return this.dragTargetState.get(uid);
    }

    clearDragTargetState() {
        return this.dragTargetState.clear();
    }

    pushDragContainer(container: DragContainerState) {
        this.dragContainer.set(container._uid, container);
    }

    deleteDragContainer(container: string | string[] | DragContainerState | DragContainerState[]) {
        if (typeof container === "string") {
            this.dragContainer.delete(container);
        } else if (Array.isArray(container)) {
            container.forEach((state) => {
                if (typeof state === "string") {
                    this.dragContainer.delete(state);
                } else {
                    this.dragContainer.delete(state._uid);
                }
            });
        } else {
            this.dragContainer.delete(container._uid);
        }
    }

    getActiveState() {
        return this.dragTargetState.get(this.activeStateId);
    }

    setActiveState(state: string | DragTargetState) {
        const id = typeof state === "string" ? state : state._uid;
        if (this.dragTargetState.has(id)) {
            this.activeStateId = id;
        } else {
            console.error(`当前activeKey(${id || ""})不存在`);
        }
    }

    deleteActiveState() {
        this.activeStateId = "";
    }

    getCurrentState = (state: DragTargetState, wraps: WrapState[], type?: StateChangeType): EventState => {
        // [rect-next 改动] 带上来源容器，allowMoveOutside 时 drop 到容器外也能算局部坐标
        const sourceContainer = state.containerId ? (this.dragContainer.get(state.containerId) ?? null) : null;
        return { currentTarget: this.currentTarget, state, wraps, changeType: type, sourceContainer };
    };

    registerEvent = (options: DragAgentProps) => {
        // [rect-next 改动] 保存 options，供 validateWhole 读取 shouldWholeContain
        this.options = options;
        this.dragEventManagement.mousedownListener = (state) => {
            this.#triggerListener("onDragStart", this.getCurrentState(state, null));
            this.#triggerListener("onStateChange", this.getCurrentState(state, null, "start"));
        };

        this.dragEventManagement.mousemoveListener = (state) => {
            this.#triggerListener("onDragMoving", this.getCurrentState(state, null));
            this.#triggerListener("onStateChange", this.getCurrentState(state, null, "moving"));
        };

        this.dragEventManagement.mouseupListener = (state) => {
            const wraps = this.validateWhole(state);
            // console.log(JSON.stringify(state));
            this.#triggerListener("onDragEnd", this.getCurrentState(state, wraps));
            this.#triggerListener("onStateChange", this.getCurrentState(state, wraps, "end"));
        };

        // 事件结束回调
        this.dragEventManagement.eventEnd = () => {
            this.deleteActiveState();
            this.currentTarget = null;
        };
    };

    /**
     * [rect-next 改动] 把 move 的局部坐标限制到来源容器内
     */
    clampLocalStateToContainer = (state: DragTargetState, container: DragContainerState): DragTargetState => {
        const maxX = Math.max(0, container.element.clientWidth - state.width);
        const maxY = Math.max(0, container.element.clientHeight - state.height);

        return {
            ...state,
            x: Math.max(0, Math.min(state.x, maxX)),
            y: Math.max(0, Math.min(state.y, maxY)),
        };
    };

    /**
     * [rect-next 改动] move 的 state.x/y 是局部坐标，命中其他容器前先转回 page
     */
    localStateToPage = (state: DragTargetState, container: DragContainerState): DragTargetState => {
        return {
            ...state,
            // [rect-next 改动] 局部坐标相对 padding box，转 page 时补 clientLeft/clientTop
            x: state.x + PositionManager.getPageXByAbsolute(container.element) + container.element.clientLeft,
            y: state.y + PositionManager.getPageYByAbsolute(container.element) + container.element.clientTop,
        };
    };

    /**
     * [rect-next 改动] 按 page 坐标做多容器命中
     */
    validatePageState = (state: DragTargetState, shouldWholeContain: boolean) => {
        const wraps: WrapState[] = [];
        Array.from(this.dragContainer.values()).forEach((item) => {
            // [rect-next 改动] 每个容器可以单独决定“完全包含”还是“重叠即可”
            const include = PositionManager.stateByContainer(state, item.element, item.shouldWholeContain ?? shouldWholeContain);
            if (include) {
                wraps.push({
                    wrap: item._uid,
                    offsetX: include[0],
                    offsetY: include[1],
                });
            }
        });
        return wraps;
    };

    // [rect-next 改动] 默认值来自 DragAgentProps，容器级 shouldWholeContain 优先
    validateWhole = (state: DragTargetState, shouldWholeContain = this.options?.shouldWholeContain ?? true) => {
        if (!this.currentTarget || !this.dragContainer?.size) return [];

        // [rect-next 改动] move 的 x/y 是来源容器局部坐标，先按 mode 决定是否 clamp / 转 page
        if (state.mode === "move") {
            const sourceContainer = state.containerId ? this.dragContainer.get(state.containerId) : null;
            if (!sourceContainer) return [];

            const localState = state.allowMoveOutside ? state : this.clampLocalStateToContainer(state, sourceContainer);
            const pageState = this.localStateToPage(localState, sourceContainer);

            if (!state.allowMoveOutside) {
                const include = PositionManager.stateByContainer(
                    pageState,
                    sourceContainer.element,
                    sourceContainer.shouldWholeContain ?? shouldWholeContain
                );

                return include
                    ? [
                          {
                              wrap: sourceContainer._uid,
                              offsetX: include[0],
                              offsetY: include[1],
                          },
                      ]
                    : [];
            }

            return this.validatePageState(pageState, shouldWholeContain);
        }

        // drag（外部拖入 / copy）的 x/y 本来就是 page 坐标
        return this.validatePageState(state, shouldWholeContain);
    };

    getEventTarget = (event: React.MouseEvent): HTMLElement => {
        // const { target } = this.#options;
        // if (target) {
        //     const eventTarget = event.target as HTMLElement;
        //     if (typeof target === "string") {
        //         return eventTarget.closest(target);
        //     } else if (eventTarget.contains(target)) {
        //         return target;
        //     } else {
        //         return null;
        //     }
        // }
        return event.currentTarget as HTMLElement;
    };

    // [rect-next 改动] move 时把来源容器传下去，DragEventManagement 直接产出局部坐标
    dragStart = (event: React.MouseEvent, id: string, sourceContainerElement?: HTMLElement) => {
        const state = this.getDragTargetState(id);
        if (state) {
            this.setActiveState(id);
            this.dragEventManagement.setDragState(state);
            const target = this.getEventTarget(event);
            this.currentTarget = target;
            this.dragEventManagement.mousedownEvent(event, target, sourceContainerElement);
        }
    };

    subscribe(type: ListenerType | keyof typeof ListenerType, listeners: ListenerHolder<EventState>) {
        this.listenerAgent.subscribe(type, listeners);
    }

    #triggerListener(type: ListenerType | keyof typeof ListenerType, ...state: any[]) {
        this.listenerAgent.trigger(type, ...state);
    }

    unsubscribe(type: ListenerType | keyof typeof ListenerType, listeners?: ListenerHolder<EventState>) {
        this.listenerAgent.unsubscribe(type, listeners);
    }

    destoryItemByUid() {
        //
    }
}
