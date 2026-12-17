# 公开遥感数据与字段

## 来源与许可

欧洲委员会联合研究中心（EC JRC）/ Google，Global Surface Water（GSW）v1.5，覆盖 1984–2024 年，2026 年发布更新。

- [官方数据下载入口](https://global-surface-water.appspot.com/download)
- [官方技术手册 v5](https://storage.googleapis.com/water-world/downloads_ancillary/DataUsersGuidev2024_v.5.pdf)
- [Pekel et al. (2016), Nature, High-resolution mapping of global surface water and its long-term changes](https://doi.org/10.1038/nature20584)

提供者的开放数据要求标明数据来源。下载时间为北京时间 2026-12-18。原始 10° × 10° 数据块西北角为 110°E、40°N，下载地址如下：

- [Occurrence](https://s3.waw4-1.cloudferro.com/swift/v1/global-surface-water/download2024/Aggregated/VER1-5/occurrence/occurrence_110E_40N_v1_5_2024.tif)
- [Seasonality](https://s3.waw4-1.cloudferro.com/swift/v1/global-surface-water/download2024/Aggregated/VER1-5/seasonality/seasonality_110E_40N_v1_5_2024.tif)
- [Transitions](https://s3.waw4-1.cloudferro.com/swift/v1/global-surface-water/download2024/Aggregated/VER1-5/transitions/transitions_110E_40N_v1_5_2024.tif)
- [Change](https://s3.waw4-1.cloudferro.com/swift/v1/global-surface-water/download2024/Aggregated/VER1-5/change/change_110E_40N_v1_5_2024.tif)

## 数据处理与文件

统一裁剪至 115.75°E–116.12°E、38.73°N–38.99°N，覆盖白洋淀及周边。此矩形是专题研究窗口，不是官方白洋淀湿地边界。

- native/ 保存裁剪后的原始像元值，GeoTIFF，EPSG:4326，0.00025°，1480 列 × 1040 行。
- rasters/ 保存颜色渲染后的 Web Mercator PNG 和供像元查询的原始值 PNG（灰度 8 位）。投影转换使用最近邻重采样保留类别。早期和末期对比图由转变图层重新分类得到。
- summary.json 和 area_statistics.csv 保存各图层代码的原始像元数量及面积估算。面积根据 WGS84 椭球上经纬度网格单元的实际面积累计，不按 Web Mercator 像元的投影面积计算。
- scripts/build_assets.py 可以从裁剪后的四个 GeoTIFF 重建地图资产。

## 图层编码

| 图层 | 编码与含义 |
|---|---|
| occurrence | 0 不出现水体；1–100 水体出现频率（%）；255 无数据 |
| seasonality | 0 非水体；1–11 源数据中的水体出现月数；12 永久水体类；255 无数据。这里的 12 按 JRC 定义，不能机械地理解为所有月份均有有效影像 |
| transitions | 0 非水体；1 始末均为永久；2 新增永久；3 永久消失；4 始末均为季节；5 新增季节；6 季节消失；7 季节转永久；8 永久转季节；9 期间短暂永久；10 期间短暂季节；255 无数据 |
| change | TIFF 0–200 对应归一化出现频率变化指数 −100 至 +100（减 100）；253 非水体；254 无同月可比观测；255 无数据 |
| early | 根据 transitions 推导：1、3、8 为永久水体；4、6、7 为季节水体；其他非缺测类别视为当时非水体 |
| late | 根据 transitions 推导：1、2、7 为永久水体；4、5、8 为季节水体；其他非缺测类别视为当时非水体 |

早期状态基于逐像元首个有代表性的观测年，不对应一个统一年份。末期状态对应 2024 年。长期出现频率、季节性和转变产品的定义及观测条件不同，因此统计面积可能略有差异。永久水体是遥感分类，不等同于观测水深、营养盐或全年逐月实测水位。GSW v1.5 使用 Landsat Collection 1（1984–2021）及 Collection 2（2022–2024），跨期比较需考虑产品方法的一致性局限。

## 新增逐月水体数据（2022–2024）

使用 GSW v1.5 Monthly History 2022 年 1 月至 2024 年 12 月的 36 个官方数据块，全部按上述相同窗口裁剪。官方下载地址按年、月替换：

`https://s3.waw4-1.cloudferro.com/swift/v1/global-surface-water/download2024/monthlyhistory/VER1-5/YYYY/YYYY_MM/monthlyhistory_110E_40N_v1_5_YYYY_MM.tif`

示例：[2024 年 4 月原始数据](https://s3.waw4-1.cloudferro.com/swift/v1/global-surface-water/download2024/monthlyhistory/VER1-5/2024/2024_04/monthlyhistory_110E_40N_v1_5_2024_04.tif)。

- monthly/：36 个真实数据 GeoTIFF（0 无有效观测、1 非水体、2 水体）。
- monthly-web/：每月一张 Web Mercator 分类 PNG 和一张原始坐标灰度编码 PNG。
- monthly-statistics.json：逐月全窗口统计及每一原始像元行的 WGS84 椭球面积（km²）。
- monthly-statistics.csv：逐月识别水域、有效观测与缺测面积、覆盖率。
- scripts/build_monthly.py：重建上述逐月统计与画面。

窗口内有 27 个月部分或完整有效观测，其余 9 个月（2022—2024 每年 1、11、12 月）完全缺测。缺测月份的水域面积用空值表示，不置零、不插值。覆盖率 = 有效观测面积 / 区域总面积 × 100%；面积使用完整像元（矩形框自动贴合像元边界）逐行累计。80% 仅作为页面提示阈值。低覆盖时识别水域面积不能视作真实全部水域面积，也不能直接推断其季节性变化。
