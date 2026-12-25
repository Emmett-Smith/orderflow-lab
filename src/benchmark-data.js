window.OrderFlowBenchmark = {
  "protocol": {
    "developmentFirstSeed": 1001,
    "testFirstSeed": 30001,
    "regimeStride": 10000,
    "developmentSessions": 96,
    "testSessions": 192,
    "falsePositiveBudget": 0.1
  },
  "thresholds": {
    "baseline": 0.8254822790489008,
    "score": 0.8873588374851721
  },
  "development": {
    "windows": 1440,
    "positives": 237,
    "baseline": {
      "tp": 21,
      "fp": 120,
      "fn": 216,
      "tn": 1083,
      "precision": 0.14893617021276595,
      "recall": 0.08860759493670886,
      "falsePositiveRate": 0.09975062344139651,
      "averagePrecision": 0.17609522267814426
    },
    "score": {
      "tp": 23,
      "fp": 120,
      "fn": 214,
      "tn": 1083,
      "precision": 0.16083916083916083,
      "recall": 0.0970464135021097,
      "falsePositiveRate": 0.09975062344139651,
      "averagePrecision": 0.17073390829253418
    }
  },
  "test": {
    "windows": 2880,
    "positives": 464,
    "baseline": {
      "tp": 43,
      "fp": 264,
      "fn": 421,
      "tn": 2152,
      "precision": 0.14006514657980457,
      "recall": 0.09267241379310345,
      "falsePositiveRate": 0.10927152317880795,
      "averagePrecision": 0.17683602190287398
    },
    "score": {
      "tp": 52,
      "fp": 243,
      "fn": 412,
      "tn": 2173,
      "precision": 0.17627118644067796,
      "recall": 0.11206896551724138,
      "falsePositiveRate": 0.1005794701986755,
      "averagePrecision": 0.18257763334586272
    }
  },
  "regimes": {
    "balanced": {
      "windows": 960,
      "positives": 156,
      "baseline": {
        "tp": 5,
        "fp": 74,
        "fn": 151,
        "tn": 730,
        "precision": 0.06329113924050633,
        "recall": 0.03205128205128205,
        "falsePositiveRate": 0.09203980099502487,
        "averagePrecision": 0.16743238188667472
      },
      "score": {
        "tp": 14,
        "fp": 95,
        "fn": 142,
        "tn": 709,
        "precision": 0.12844036697247707,
        "recall": 0.08974358974358974,
        "falsePositiveRate": 0.1181592039800995,
        "averagePrecision": 0.16708631933991833
      }
    },
    "thin": {
      "windows": 960,
      "positives": 160,
      "baseline": {
        "tp": 18,
        "fp": 77,
        "fn": 142,
        "tn": 723,
        "precision": 0.18947368421052632,
        "recall": 0.1125,
        "falsePositiveRate": 0.09625,
        "averagePrecision": 0.19818443852573078
      },
      "score": {
        "tp": 23,
        "fp": 81,
        "fn": 137,
        "tn": 719,
        "precision": 0.22115384615384615,
        "recall": 0.14375,
        "falsePositiveRate": 0.10125,
        "averagePrecision": 0.2105169637700425
      }
    },
    "news": {
      "windows": 960,
      "positives": 148,
      "baseline": {
        "tp": 20,
        "fp": 113,
        "fn": 128,
        "tn": 699,
        "precision": 0.15037593984962405,
        "recall": 0.13513513513513514,
        "falsePositiveRate": 0.13916256157635468,
        "averagePrecision": 0.1706131976296063
      },
      "score": {
        "tp": 15,
        "fp": 67,
        "fn": 133,
        "tn": 745,
        "precision": 0.18292682926829268,
        "recall": 0.10135135135135136,
        "falsePositiveRate": 0.08251231527093596,
        "averagePrecision": 0.18448235677795877
      }
    }
  }
};
