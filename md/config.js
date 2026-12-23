// ===== 文档菜单配置 =====
// 新增笔记：把 .md 文件放进 md/bridge/ 对应目录，再在这里登记 path 与 label 即可。
export const DOC_GROUPS = [
  {
    title: '桥牌笔记',
    files: [
      { path: 'bridge/00_Index.md', label: '00 · 索引 Index' },
      { path: 'bridge/01_Glossary.md', label: '01 · 术语表 Glossary' },
      { path: 'bridge/02_2_1_GF.md', label: '02 · 二盖一逼局 2/1 GF' },
      { path: 'bridge/03_Declarer.md', label: '03 · 坐庄 Declarer' },
      { path: 'bridge/04_Defense.md', label: '04 · 防守 Defense' },
      { path: 'bridge/06_Others.md', label: '06 · 其它 Others' },
    ],
  },
  {
    title: '约定叫 Conventions',
    parent: '桥牌笔记',
    files: [
      { path: 'bridge/05_conventions/00_Index.md', label: '00 · 索引 Index' },
      { path: 'bridge/05_conventions/01_Opening_1NT.md', label: '01 · 开叫 1NT' },
      { path: 'bridge/05_conventions/02_Constructive_bidding.md', label: '02 · 建设性叫牌' },
      { path: 'bridge/05_conventions/03_Slam_bidding.md', label: '03 · 满贯叫牌' },
      { path: 'bridge/05_conventions/04_Defensive_bidding.md', label: '04 · 防守叫牌' },
    ],
  },
];
