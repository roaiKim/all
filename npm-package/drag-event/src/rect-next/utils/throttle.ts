/**
 * [rect-next 改动] 给返回函数补 this 类型，并直接用 this 调 func，去掉 no-this-alias 和 tsc 报错。
 */
interface ThrottleOptions {
    leading?: boolean;
    trailing?: boolean;
}

export function throttle<T extends (...args: any[]) => any>(
    func: T,
    interval: number,
    options: ThrottleOptions = {}
): (...args: Parameters<T>) => void {
    let lastTime = 0;
    let timeoutId: number | null = null;
    const { leading = true, trailing = true } = options;

    // [rect-next 改动] 显式声明 this，避免隐式 any
    return function (this: unknown, ...args: Parameters<T>): void {
        const now = Date.now();

        // 如果是第一次调用且不允许立即执行，则更新lastTime
        if (!lastTime && !leading) {
            lastTime = now;
        }

        // 计算剩余时间
        const remainingTime = interval - (now - lastTime);

        // 如果剩余时间小于等于0，则执行函数
        if (remainingTime <= 0) {
            if (timeoutId !== null) {
                clearTimeout(timeoutId);
                timeoutId = null;
            }
            lastTime = now;
            func.apply(this, args);
        }
        // 如果允许 trailing 且没有定时器，则设置定时器
        else if (trailing && timeoutId === null) {
            timeoutId = setTimeout(() => {
                lastTime = leading ? Date.now() : 0;
                timeoutId = null;
                func.apply(this, args);
            }, remainingTime);
        }
    };
}
