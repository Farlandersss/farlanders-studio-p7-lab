// Original P6 regression fixture.
export const SANDBOX_EXAMPLE={
  "format": "farlanders-module",
  "schema": 2,
  "id": "riverglass-basin",
  "version": "1.0.0",
  "title": "玻璃河谷",
  "author": "Farlanders Studio",
  "description": "原创开放式回归战役：三个独立委托、往返探索、时间事件、不同结局。",
  "world": "玻璃河谷是独立原创奇幻区域，河上的工坊和赶集人依靠古老的水利与信号设施。玩家可自行选择是否参与各项委托。",
  "start": "square",
  "flags": [
    {
      "id": "flood",
      "label": "涨水",
      "initial": false
    },
    {
      "id": "proof",
      "label": "找到证据",
      "initial": false
    },
    {
      "id": "signal",
      "label": "信号恢复",
      "initial": false
    },
    {
      "id": "council",
      "label": "会议召开",
      "initial": false
    }
  ],
  "quests": [
    {
      "id": "water",
      "title": "修复水渠",
      "description": "检查山间供水设施。"
    },
    {
      "id": "archive",
      "title": "追查旧契约",
      "description": "寻找商会遗失的文件。"
    },
    {
      "id": "relay",
      "title": "恢复信号",
      "description": "修好通向外地的传讯装置。"
    }
  ],
  "npcs": [
    {
      "id": "scribe",
      "name": "书记员 南栀",
      "description": "负责登记市集的公共委托。"
    }
  ],
  "scenes": [
    {
      "id": "square",
      "title": "河谷市集",
      "location": "公共广场",
      "text": "你可以领取任意委托，或者休息等待。",
      "x": 48,
      "y": 55,
      "npcs": [
        "scribe"
      ],
      "choices": [
        {
          "id": "accept-water",
          "label": "领取：修复水渠",
          "to": "square",
          "minutes": 0,
          "conditions": [
            {
              "kind": "quest",
              "id": "water",
              "value": "inactive"
            }
          ],
          "effects": [
            {
              "kind": "quest",
              "id": "water",
              "value": "active"
            }
          ],
          "result": ""
        },
        {
          "id": "accept-archive",
          "label": "领取：追查旧契约",
          "to": "square",
          "minutes": 0,
          "conditions": [
            {
              "kind": "quest",
              "id": "archive",
              "value": "inactive"
            }
          ],
          "effects": [
            {
              "kind": "quest",
              "id": "archive",
              "value": "active"
            }
          ],
          "result": ""
        },
        {
          "id": "accept-relay",
          "label": "领取：恢复信号",
          "to": "square",
          "minutes": 0,
          "conditions": [
            {
              "kind": "quest",
              "id": "relay",
              "value": "inactive"
            }
          ],
          "effects": [
            {
              "kind": "quest",
              "id": "relay",
              "value": "active"
            }
          ],
          "result": ""
        },
        {
          "id": "to-water",
          "label": "前往水渠",
          "to": "water",
          "minutes": 60,
          "conditions": [
            {
              "kind": "quest",
              "id": "water",
              "value": "active"
            }
          ],
          "effects": [],
          "result": ""
        },
        {
          "id": "to-archive",
          "label": "前往旧档案馆",
          "to": "archive",
          "minutes": 30,
          "conditions": [
            {
              "kind": "quest",
              "id": "archive",
              "value": "active"
            }
          ],
          "effects": [],
          "result": ""
        },
        {
          "id": "to-relay",
          "label": "前往信号台",
          "to": "relay",
          "minutes": 45,
          "conditions": [
            {
              "kind": "quest",
              "id": "relay",
              "value": "active"
            }
          ],
          "effects": [],
          "result": ""
        },
        {
          "id": "wait",
          "label": "等待一小时",
          "to": "square",
          "minutes": 60,
          "conditions": [],
          "effects": [],
          "result": ""
        },
        {
          "id": "finish-all",
          "label": "参加议事会",
          "to": "council",
          "minutes": 15,
          "conditions": [
            {
              "kind": "quest",
              "id": "water",
              "value": "completed"
            },
            {
              "kind": "quest",
              "id": "archive",
              "value": "completed"
            },
            {
              "kind": "quest",
              "id": "relay",
              "value": "completed"
            },
            {
              "kind": "flag",
              "id": "council",
              "value": true
            }
          ],
          "effects": [],
          "result": ""
        },
        {
          "id": "finish-early",
          "label": "暂时结束旅程",
          "to": "end",
          "minutes": 0,
          "conditions": [],
          "effects": [],
          "result": ""
        }
      ]
    },
    {
      "id": "water",
      "title": "山间水渠",
      "location": "河谷北端",
      "text": "水渠需要清理。",
      "x": 25,
      "y": 20,
      "npcs": [],
      "choices": [
        {
          "id": "repair",
          "label": "修复水渠",
          "to": "water",
          "minutes": 45,
          "conditions": [
            {
              "kind": "quest",
              "id": "water",
              "value": "active"
            },
            {
              "kind": "flag",
              "id": "flood",
              "value": false
            }
          ],
          "effects": [
            {
              "kind": "quest",
              "id": "water",
              "value": "completed"
            }
          ],
          "result": "清除堵塞物，供水恢复。"
        },
        {
          "id": "repair-flood",
          "label": "绕行高地，修复水渠",
          "to": "water",
          "minutes": 90,
          "conditions": [
            {
              "kind": "quest",
              "id": "water",
              "value": "active"
            },
            {
              "kind": "flag",
              "id": "flood",
              "value": true
            }
          ],
          "effects": [
            {
              "kind": "quest",
              "id": "water",
              "value": "completed"
            }
          ],
          "result": "从高地安全修复供水设施。"
        },
        {
          "id": "back-water",
          "label": "返回市集",
          "to": "square",
          "minutes": 60,
          "conditions": [],
          "effects": [],
          "result": ""
        }
      ]
    },
    {
      "id": "archive",
      "title": "旧档案馆",
      "location": "河谷东端",
      "text": "可调查遗失的契约。",
      "x": 80,
      "y": 35,
      "npcs": [],
      "choices": [
        {
          "id": "search",
          "label": "查阅契约",
          "to": "archive",
          "minutes": 40,
          "conditions": [
            {
              "kind": "quest",
              "id": "archive",
              "value": "active"
            }
          ],
          "effects": [
            {
              "kind": "flag",
              "id": "proof",
              "value": true
            },
            {
              "kind": "quest",
              "id": "archive",
              "value": "completed"
            }
          ],
          "result": "找到相关档案。"
        },
        {
          "id": "back-archive",
          "label": "返回市集",
          "to": "square",
          "minutes": 30,
          "conditions": [],
          "effects": [],
          "result": ""
        }
      ]
    },
    {
      "id": "relay",
      "title": "信号台",
      "location": "河谷南端",
      "text": "信号台需要校准。",
      "x": 70,
      "y": 80,
      "npcs": [],
      "choices": [
        {
          "id": "fix",
          "label": "校准信号",
          "to": "relay",
          "minutes": 35,
          "conditions": [
            {
              "kind": "quest",
              "id": "relay",
              "value": "active"
            }
          ],
          "effects": [
            {
              "kind": "flag",
              "id": "signal",
              "value": true
            },
            {
              "kind": "quest",
              "id": "relay",
              "value": "completed"
            }
          ],
          "result": "信号已恢复。"
        },
        {
          "id": "back-relay",
          "label": "返回市集",
          "to": "square",
          "minutes": 45,
          "conditions": [],
          "effects": [],
          "result": ""
        }
      ]
    },
    {
      "id": "council",
      "title": "河谷议事会",
      "location": "公共议事厅",
      "text": "三项委托均已解决，议事会开始。",
      "x": 20,
      "y": 80,
      "npcs": [],
      "choices": []
    },
    {
      "id": "end",
      "title": "暂别河谷",
      "location": "河谷出口",
      "text": "旅程暂告一段落。",
      "x": 90,
      "y": 90,
      "npcs": [],
      "choices": []
    }
  ],
  "sandbox": {
    "events": [
      {
        "id": "flood-arrives",
        "at": 240,
        "conditions": [],
        "effects": [
          {
            "kind": "flag",
            "id": "flood",
            "value": true
          }
        ],
        "text": "河谷涨水，低处道路封闭。"
      },
      {
        "id": "council-opens",
        "at": 300,
        "conditions": [
          {
            "kind": "flag",
            "id": "signal",
            "value": true
          }
        ],
        "effects": [
          {
            "kind": "flag",
            "id": "council",
            "value": true
          }
        ],
        "text": "收到传讯后，议事会开始讨论各项委托。"
      }
    ],
    "secrets": [
      {
        "id": "contract-secret",
        "conditions": [
          {
            "kind": "flag",
            "id": "proof",
            "value": true
          }
        ],
        "text": "证据显示公用水渠的维护款被误记为私人债务。"
      }
    ]
  }
};
