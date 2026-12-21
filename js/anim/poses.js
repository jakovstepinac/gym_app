// Položaji zglobova u koordinatama 0–100 (SVG viewBox 0 0 100 100).
// Svaka animacija: props (oprema koja se crta statično) + frames (ključni položaji, animacija ide naprijed-natrag).
export const POSES = {
  benchPress: {
    props: 'bench',
    frames: [
      { // ruke ispružene
        head: [18, 56], neck: [26, 58], hip: [56, 60],
        lElbow: [28, 42], lHand: [29, 27], rElbow: [30, 42], rHand: [31, 27],
        lKnee: [68, 50], lFoot: [72, 74], rKnee: [70, 50], rFoot: [74, 74],
        plate: [30, 27],
      },
      { // šipka na prsima
        head: [18, 56], neck: [26, 58], hip: [56, 60],
        lElbow: [22, 68], lHand: [31, 50], rElbow: [24, 68], rHand: [33, 50],
        lKnee: [68, 50], lFoot: [72, 74], rKnee: [70, 50], rFoot: [74, 74],
        plate: [32, 50],
      },
    ],
  },
  pullUp: {
    props: 'pullbar',
    frames: [
      { // visi
        head: [50, 31], neck: [50, 38], hip: [50, 64],
        lElbow: [42, 25], lHand: [38, 12], rElbow: [58, 25], rHand: [62, 12],
        lKnee: [48, 80], lFoot: [47, 95], rKnee: [52, 80], rFoot: [53, 95],
      },
      { // brada iznad šipke
        head: [50, 9], neck: [50, 17], hip: [50, 43],
        lElbow: [33, 24], lHand: [38, 12], rElbow: [67, 24], rHand: [62, 12],
        lKnee: [47, 59], lFoot: [45, 74], rKnee: [53, 59], rFoot: [55, 74],
      },
    ],
  },
  squat: {
    props: 'floor',
    frames: [
      { // stoji
        head: [50, 12], neck: [50, 21], hip: [50, 52],
        lElbow: [41, 27], lHand: [47, 21], rElbow: [43, 28], rHand: [49, 22],
        lKnee: [51, 72], lFoot: [50, 93], rKnee: [53, 72], rFoot: [52, 93],
        plate: [51, 20],
      },
      { // dolje
        head: [61, 31], neck: [57, 38], hip: [36, 66],
        lElbow: [48, 44], lHand: [55, 38], rElbow: [50, 45], rHand: [57, 39],
        lKnee: [61, 70], lFoot: [50, 93], rKnee: [63, 71], rFoot: [52, 93],
        plate: [57, 37],
      },
    ],
  },
};
