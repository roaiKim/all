/**
 * [rect-next 改动]
 * 1. DragState.x/y 按 mode 区分：
 *    - mode="drag"（外部拖入 / copy）：page 坐标
 *    - mode="move"（容器内移动）：相对来源容器的局部坐标
 * 2. 用 sourceContainerElement 计算 move 的局部坐标，不再在 DragItem 里转换。
 * 3. 保留 grabOffset，拖拽过程中 item 不会跳到鼠标中心。
 */
import { throttle } from "../utils/throttle";
import { ToolManager } from "../utils/tool-manager";

export type DragTargetMoveType = "drag" | "move" | "resize" | null;

export interface DragState {
    _uid: string;
    /** [rect-next 改动] mode="drag" 时是 page 坐标；mode="move" 时是来源容器局部坐标 */
    x: number;
    y: number;
    width: number;
    height: number;
    draging: boolean;
    moving: boolean;
    // [rect-next 改动] 记录来源容器，外部拖入时为空
    containerId?: string;
    /** [rect-next 改动] 内部 move 时是否允许拖出容器 */
    allowMoveOutside?: boolean;
    mode: DragTargetMoveType;
}

export interface DragBaseEventManagerProps {
    frequency?: number;
    shouldWholeContain?: boolean;
}

const defaultState = {
    frequency: 40,
    shouldWholeContain: true,
};

export class DragEventManagement {
    container: HTMLElement;
    dragTarget: HTMLElement;
    #dragState: DragState;
    #registerMousemove: (event: any) => void;
    // [rect-next 改动] 原来的 offsetX/offsetY 是 curtain 的容器原点，这里改成鼠标抓取偏移
    #grabOffsetX: number = 0;
    #grabOffsetY: number = 0;
    /** [rect-next 改动] move 时用来把 page 坐标转成容器局部坐标 */
    #sourceContainerElement: HTMLElement | null = null;
    #options: DragBaseEventManagerProps;
    constructor(props: DragBaseEventManagerProps) {
        this.container = document.body;

        this.#options = Object.assign({}, defaultState, props);

        this.#dragState = this.initialDragState();

        this.#registerMousemove = throttle(this.#mousemoveHander, this.#options.frequency);
    }

    destroy() {
        this.container?.removeEventListener("mousemove", this.#registerMousemove);
        this.container?.removeEventListener("mouseup", this.#registerMouseup);
        this.container?.removeEventListener("mouseleave", this.#registerMouseup);
    }

    /**
     * [rect-next 改动] 按 mode 返回坐标：
     * - drag：page
     * - move：相对来源容器
     */
    #getDragPosition = (event: { pageX: number; pageY: number }) => {
        const pageX = event.pageX - this.#grabOffsetX;
        const pageY = event.pageY - this.#grabOffsetY;

        if (this.#dragState.mode === "move" && this.#sourceContainerElement) {
            const rect = this.#sourceContainerElement.getBoundingClientRect();
            return {
                // [rect-next 改动] 绝对定位元素的 left/top 相对 padding box，要加上 clientLeft/clientTop
                x: pageX - (rect.left + this.#sourceContainerElement.clientLeft + window.pageXOffset),
                y: pageY - (rect.top + this.#sourceContainerElement.clientTop + window.pageYOffset),
            };
        }

        return { x: pageX, y: pageY };
    };

    mousedownEvent = (event: React.MouseEvent, dragTarget: HTMLElement, sourceContainerElement?: HTMLElement) => {
        event.preventDefault();
        if (!dragTarget) return;
        this.dragTarget = dragTarget;
        this.#sourceContainerElement = sourceContainerElement || null;

        const dragTargetRect = this.dragTarget.getBoundingClientRect();
        this.#dragState.width = dragTargetRect.width;
        this.#dragState.height = dragTargetRect.height;

        // [rect-next 改动] 记录鼠标在元素内部的抓取点，拖拽过程中保持相对位置，避免跳到元素中心
        this.#grabOffsetX = event.pageX - (dragTargetRect.left + window.pageXOffset);
        this.#grabOffsetY = event.pageY - (dragTargetRect.top + window.pageYOffset);

        // [rect-next 改动] drag 用 page；move 用来源容器局部坐标
        const position = this.#getDragPosition(event);
        this.#dragState.x = ToolManager.numberPrecision(position.x);
        this.#dragState.y = ToolManager.numberPrecision(position.y);
        this.#dragState.draging = true;

        this.mousedownListener(this.getDragState());
        this.container.addEventListener("mousemove", this.#registerMousemove);
        this.container.addEventListener("mouseup", this.#registerMouseup);
        this.container.addEventListener("mouseleave", this.#registerMouseup);
    };

    #mousemoveHander = (event: MouseEvent) => {
        event.preventDefault();
        if (!this.dragTarget) return;

        this.#dragState.moving = true;
        // [rect-next 改动] drag 用 page；move 用来源容器局部坐标
        const position = this.#getDragPosition(event);
        this.#dragState.x = ToolManager.numberPrecision(position.x);
        this.#dragState.y = ToolManager.numberPrecision(position.y);

        this.mousemoveListener(this.getDragState());
    };

    #registerMouseup = (event: MouseEvent) => {
        event.preventDefault();
        this.#dragState.draging = false;
        this.#dragState.moving = false;
        this.mouseupListener(this.getDragState());

        this.#dragState = this.initialDragState();
        this.dragTarget = null;
        this.#grabOffsetX = 0;
        this.#grabOffsetY = 0;
        this.#sourceContainerElement = null;
        this.destroy();
        this.eventEnd();
    };

    setDragState = (dragState: Partial<DragState>) => {
        this.#dragState = Object.assign({}, this.#dragState, dragState);
    };

    initialDragState(dragState?: Partial<DragState>): DragState {
        return { _uid: "", x: 0, y: 0, width: 0, height: 0, draging: false, moving: false, mode: null, ...dragState };
    }

    getDragState = () => {
        return { ...this.#dragState };
    };

    // [rect-next 改动] 参数改成下划线前缀，避免 noUnusedParameters 报错
    mousedownListener = (_dragState: DragState) => {};
    mousemoveListener = (_dragState: DragState) => {};
    mouseupListener = (_dragState: DragState) => {};
    eventEnd = () => {};
}
