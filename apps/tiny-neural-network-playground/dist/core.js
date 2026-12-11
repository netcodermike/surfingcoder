export const xor = [
    [
        -1,
        -1,
        0
    ],
    [
        -1,
        1,
        1
    ],
    [
        1,
        -1,
        1
    ],
    [
        1,
        1,
        0
    ]
];
export function create(seed = 7) {
    if (!Number.isSafeInteger(seed)) throw new RangeError('Use a whole-number initialization seed.');
    let state = seed;
    const random = ()=>{
        state = Math.imul(state, 1664525) + 1013904223 >>> 0;
        return state / 4294967296 - .5;
    };
    return {
        w: Array.from({
            length: 4
        }, ()=>[
                random() * 2,
                random() * 2
            ]),
        b: [
            0,
            0,
            0,
            0
        ],
        v: Array.from({
            length: 4
        }, ()=>random() * 2),
        bias: 0,
        epochs: 0
    };
}
function forward(model, inputs) {
    const h = model.w.map((weights, i)=>Math.tanh(weights[0] * inputs[0] + weights[1] * inputs[1] + model.b[i]));
    const z = h.reduce((value, hidden, i)=>value + hidden * model.v[i], model.bias);
    const tail = Math.exp(-Math.abs(z));
    return {
        h,
        z,
        y: z >= 0 ? 1 / (1 + tail) : tail / (1 + tail)
    };
}
export function predict(model, inputs) {
    const { h, y } = forward(model, inputs);
    return {
        h,
        y
    };
}
export function crossEntropy(model) {
    let loss = 0;
    for (const [x, y, target] of xor){
        const { z } = forward(model, [
            x,
            y
        ]);
        const signed = target ? -z : z;
        loss += Math.max(0, signed) + Math.log1p(Math.exp(-Math.abs(signed)));
    }
    return loss / xor.length;
}
export function train(model, epochs = 1000, learningRate = .15) {
    if (!Number.isInteger(epochs) || epochs < 1 || epochs > 10000) {
        throw new RangeError('Use 1–10,000 epochs per step.');
    }
    if (!Number.isFinite(learningRate) || learningRate < .001 || learningRate > 1) {
        throw new RangeError('Use a learning rate from 0.001 to 1.');
    }
    for(let epoch = 0; epoch < epochs; epoch++){
        for (const [x, y, target] of xor){
            const { h, y: probability } = forward(model, [
                x,
                y
            ]);
            const delta = probability - target;
            for(let i = 0; i < 4; i++){
                const derivative = learningRate * delta * model.v[i] * (1 - h[i] * h[i]);
                model.v[i] -= learningRate * delta * h[i];
                model.w[i][0] -= derivative * x;
                model.w[i][1] -= derivative * y;
                model.b[i] -= derivative;
            }
            model.bias -= learningRate * delta;
        }
    }
    model.epochs += epochs;
    return crossEntropy(model);
}
