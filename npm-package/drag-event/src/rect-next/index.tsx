/**
 * [rect-next 改动]
 * 1. 数据更新逻辑移到 DragContext 内部，消费方只把 nextItems 写回 state。
 * 2. onDragEnd 不再承担 copy/move 判断；需要生命周期时单独传 onDragEnd。
 * 3. 增加 shouldWholeContain 切换按钮，方便验证“完全包含 / 有重叠即可”。
 * 4. 增加 allowMoveOutside 切换按钮，验证容器内 move 是否允许拖出容器。
 * 5. 增加 contentRef：把 item 的实际定位父级作为容器坐标原点，消除 border 偏移。
 */
import { useRef, useState } from "react";
import { DragContainer } from "./components/DragContainer";
import { DragContext } from "./components/DragContext";
import { DragItem } from "./components/DragItem";
import type { DragItemState } from "./event/apply-drop";
import "./index.less";

function Rect() {
    const [state, setState] = useState<DragItemState[]>([]);
    // [rect-next 改动] true: 必须完全在容器内；false: 与容器有重叠即可
    const [shouldWholeContain, setShouldWholeContain] = useState(false);
    // [rect-next 改动] 容器内 move 时是否允许拖出容器
    const [allowMoveOutside, setAllowMoveOutside] = useState(false);
    // [rect-next 改动] item 的实际定位父级，作为容器坐标原点
    const contentRef = useRef<HTMLDivElement | null>(null);

    return (
        // [rect-next 改动] items + onChange：库内部算 nextItems，业务只负责 setState
        <DragContext items={state} onChange={setState}>
            <div className={"rect-container"}>
                <DragItem>
                    <div className={"rect-box"}></div>
                </DragItem>
                <DragItem>
                    <div className={"rect-box"}></div>
                </DragItem>
            </div>
            <div style={{ display: "flex", alignItems: "flex-start" }}>
                <div style={{ marginRight: 20, width: 180, display: "flex", flexDirection: "column", gap: 8 }}>
                    <button type="button" onClick={() => setShouldWholeContain((prev) => !prev)}>
                        {shouldWholeContain ? "必须完全在容器内" : "有重叠即可"}
                    </button>
                    {/* [rect-next 改动] 内部 move 是否允许拖出容器 */}
                    <button type="button" onClick={() => setAllowMoveOutside((prev) => !prev)}>
                        {allowMoveOutside ? "允许拖出容器" : "限制在容器内"}
                    </button>
                </div>
                {/* [rect-next 改动] 容器级覆盖 shouldWholeContain / allowMoveOutside */}
                <DragContainer shouldWholeContain={shouldWholeContain} allowMoveOutside={allowMoveOutside} contentRef={contentRef}>
                    <div ref={contentRef} className="rosen-container-1">
                        {state.map((item) => (
                            <DragItem key={item.uid} id={item.uid} width={item.width} height={item.height} y={item.y} x={item.x}>
                                <div className="rosen-item-1"></div>
                            </DragItem>
                        ))}
                    </div>
                </DragContainer>
            </div>
        </DragContext>
    );
}

export default Rect;
