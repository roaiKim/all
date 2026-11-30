/**
 * [rect-next 改动]
 * 把原来写在消费方 onDragEnd 里的 copy/move 逻辑收进库内部。
 * DragContext 在 drop 时同步算出 nextItems，再通过 onChange(nextItems) 交回业务。
 */
import { v4 } from "uuid";
import type { EventState } from "./agent";

export interface DragItemState {
    uid: string;
    width: number;
    height: number;
    x: number;
    y: number;
}

/**
 * @description 计算本次 drop 的局部坐标
 * - 落到容器：用目标容器的 offset
 * - 拖到容器外且 allowMoveOutside=true：move 的 state.x/y 本身已是来源容器局部坐标
 * - 其他情况返回 null
 */
function getDropOffset(event: EventState) {
    if (event.wraps?.length) {
        return { offsetX: event.wraps[0].offsetX, offsetY: event.wraps[0].offsetY };
    }

    // [rect-next 改动] move 时 state.x/y 已经是来源容器局部坐标，直接使用
    if (event.state.allowMoveOutside && event.state.mode === "move") {
        return { offsetX: event.state.x, offsetY: event.state.y };
    }

    return null;
}

/**
 * @description 根据一次拖拽结束事件计算下一份 items
 * - 拖到容器外且不允许拖出：返回原数组，不触发 onChange
 * - copy：末尾追加新 item
 * - move：按 _uid 更新目标容器局部坐标
 */
export function applyDrop(items: DragItemState[], event: EventState): DragItemState[] {
    if (event.state.mode === "drag") {
        if (!event.wraps?.length) return items;

        // [rect-next 改动] wraps[0] 的 offset 已经是目标容器局部坐标
        const { offsetX, offsetY } = event.wraps[0];

        return [
            ...items,
            {
                uid: v4(),
                width: event.state.width,
                height: event.state.height,
                x: offsetX,
                y: offsetY,
            },
        ];
    }

    if (event.state.mode !== "move") return items;

    // [rect-next 改动] 允许拖出容器时，即使没有命中 wraps，也按来源容器算局部坐标
    const offset = getDropOffset(event);
    if (!offset) return items;

    let changed = false;
    const nextItems = items.map((item) => {
        if (item.uid !== event.state._uid) return item;

        changed = true;
        return {
            ...item,
            width: event.state.width,
            height: event.state.height,
            x: offset.offsetX,
            y: offset.offsetY,
        };
    });

    // [rect-next 改动] 没找到对应 item 时返回原数组，避免无意义 setState
    return changed ? nextItems : items;
}
