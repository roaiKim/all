/**
 * [rect-next 改动]
 * 1. stateByContainer 的 config=true 改为“四边完全包含”，含贴边，并用 epsilon 处理小数误差。
 * 2. stateByContainer 的 config=false 从“左上角在容器内”改为“矩形交集 > 0 即算重叠”。
 * 3. 参数名、返回结构保持不变；未命中统一返回 null。
 * 4. isChildrenInContainer 在 rect-next 中没有使用，保持原实现。
 */
import { ToolManager } from "./tool-manager";

// [rect-next 改动] 坐标会被四舍五入到 2 位小数，contain 判断留一点误差
const CONTAIN_EPSILON = 0.01;

export class PositionManager {
    /**
     * @description 获取元素的宽
     * @param element HTMLElement
     * @returns number
     */
    static getElementWidth(element: HTMLElement) {
        const rect = element.getBoundingClientRect();
        return rect.width;
    }

    /**
     * @description 获取元素的宽
     * @param element HTMLElement
     * @returns number
     */
    static getElementHeight(element: HTMLElement) {
        const rect = element.getBoundingClientRect();
        return rect.height;
    }

    /**
     * @description 鼠标事件获取 pageX
     * @param event MouseEvent
     * @returns number
     */
    static getPageX(event: MouseEvent) {
        return event.pageX;
    }

    /**
     * @description 鼠标事件获取 pageY
     * @param event MouseEvent
     * @returns number
     */
    static getPageY(event: MouseEvent) {
        return event.pageY;
    }

    /**
     * @description 获取元素 坐标 pageX
     * @param element 元素 HTMLElement
     * @returns number
     */
    static getPageXByAbsolute(element: HTMLElement) {
        const elementRect = element.getBoundingClientRect();
        return elementRect.x + window.pageXOffset;
    }

    /**
     * @description 获取元素 坐标 pageY
     * @param element 元素 HTMLElement
     * @returns number
     */
    static getPageYByAbsolute(element: HTMLElement) {
        const elementRect = element.getBoundingClientRect();
        return elementRect.y + window.pageYOffset;
    }

    /**
     * @description 检测 State 是否在 B Element 中
     * @param children state x y width height
     * @param container HTMLElement
     * @param config true: 必须完全包含；false: 有重叠即可
     * @returns 命中时返回相对容器内容区（padding box）的 [x, y]，否则返回 null
     */
    static stateByContainer(state: Record<"x" | "y" | "width" | "height", number>, containerElement: HTMLElement, config: boolean = false) {
        if (!state || !containerElement) return null;

        const childrenX = state.x;
        const childrenY = state.y;
        const childrenRight = childrenX + state.width;
        const childrenBottom = childrenY + state.height;

        // [rect-next 改动] 绝对定位元素的 left/top 相对容器 padding box，
        // 所以这里用 clientLeft/clientTop + clientWidth/clientHeight，避免 border 造成的偏移
        const containerX = this.getPageXByAbsolute(containerElement) + containerElement.clientLeft;
        const containerY = this.getPageYByAbsolute(containerElement) + containerElement.clientTop;
        const containerRight = containerX + containerElement.clientWidth;
        const containerBottom = containerY + containerElement.clientHeight;

        if (config) {
            // [rect-next 改动] 原来的严格 > / < 改为 >= / <=，贴边也算完全包含；epsilon 避免小数误差
            const contained =
                childrenX >= containerX - CONTAIN_EPSILON &&
                childrenY >= containerY - CONTAIN_EPSILON &&
                childrenRight <= containerRight + CONTAIN_EPSILON &&
                childrenBottom <= containerBottom + CONTAIN_EPSILON;

            return contained ? [childrenX - containerX, childrenY - containerY] : null;
        }

        // [rect-next 改动] 原来的 false 分支只判断左上角，这里改成矩形交集
        // 部分重叠：两个矩形交集宽高都大于 0
        const overlapWidth = Math.min(childrenRight, containerRight) - Math.max(childrenX, containerX);
        const overlapHeight = Math.min(childrenBottom, containerBottom) - Math.max(childrenY, containerY);

        return overlapWidth > 0 && overlapHeight > 0 ? [childrenX - containerX, childrenY - containerY] : null;
    }

    /**
     * @description 检测 State 是否在 B Element 中
     * @param children HTMLElement
     * @param container HTMLElement
     * @param config 是否完全包含
     * @returns boolean
     */
    static isChildrenInContainer(childrenElement: HTMLElement, containerElement: HTMLElement, config: boolean = false) {
        if (!childrenElement || !containerElement) return false;
        const childrenX = this.getPageXByAbsolute(childrenElement);
        const childrenY = this.getPageYByAbsolute(childrenElement);
        const containerX = this.getPageXByAbsolute(containerElement);
        const containerY = this.getPageYByAbsolute(containerElement);
        const containerWidth = this.getElementWidth(containerElement);
        const containerHeight = this.getElementHeight(containerElement);
        const childrenWidth = this.getElementWidth(childrenElement);
        const childrenHeight = this.getElementHeight(childrenElement);
        const childrenRectXRange = [childrenX, childrenX + childrenWidth]; // children X range
        const childrenRectYRange = [childrenY, childrenY + childrenHeight];
        const containerRectXRange = [containerX, containerX + containerWidth];
        const containerRectYRange = [containerY, containerY + containerHeight];
        if (config) {
            return (
                childrenRectXRange[0] > containerRectXRange[0] &&
                childrenRectXRange[0] < containerRectXRange[1] &&
                childrenRectYRange[0] > containerRectYRange[0] &&
                childrenRectYRange[0] < containerRectYRange[1] &&
                //
                childrenRectXRange[1] < containerRectXRange[1] &&
                childrenRectYRange[1] < containerRectYRange[1]
            );
        } else {
            return (
                childrenRectXRange[0] > containerRectXRange[0] &&
                childrenRectXRange[0] < containerRectXRange[1] &&
                childrenRectYRange[0] > containerRectYRange[0] &&
                childrenRectYRange[0] < containerRectYRange[1]
            );
        }
    }

    static getRectState(element: HTMLElement) {
        if (element) {
            const { width, height, x, y } = element.getBoundingClientRect();
            return ToolManager.numberObjectPrecision({
                width,
                height,
                x: x + window.pageXOffset,
                y: y + window.pageYOffset,
            });
        }

        return {
            width: 0,
            height: 0,
            x: 0,
            y: 0,
        };
    }

    static getPositionByContainer(childrenElement: HTMLElement, containerElement: HTMLElement) {
        if (!childrenElement || !containerElement) return { x: 0, y: 0 };
        const childrenX = this.getPageXByAbsolute(childrenElement);
        const childrenY = this.getPageYByAbsolute(childrenElement);
        const containerX = this.getPageXByAbsolute(containerElement);
        const containerY = this.getPageYByAbsolute(containerElement);

        return ToolManager.numberObjectPrecision({
            x: childrenX - containerX,
            y: childrenY - containerY,
        });
    }
}
