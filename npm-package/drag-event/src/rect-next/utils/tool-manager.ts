/**
 * [rect-next 改动] numberObjectPrecision 改成显式 Record 累加，去掉 as any 和索引类型报错。
 */
import { v4 } from "uuid";

export class ToolManager {
    /**
     * @description 获取一个Uid
     * @returns uid string
     */
    static getUid() {
        return v4();
    }

    // 处理数字精度问题
    static numberPrecision(number: number, precision = 2) {
        return Number(number.toFixed(precision));
    }

    // [rect-next 改动] 用 Record<string, number> 做 reduce 初值，避免 {} 不能索引
    static numberObjectPrecision<T extends Record<string, number>>(state: T): T {
        return Object.entries(state).reduce<Record<string, number>>((prev, [key, value]) => {
            prev[key] = this.numberPrecision(value);
            return prev;
        }, {}) as T;
    }

    // static getPluginInstance(type: string) {

    // }
}
