/* Cartographic details shared by the north-up chart and the relief model. */
const HarbourOutdoors = (() => {
  'use strict';
  // HKHA PRH stock via CSDI 42518, LandsD Building 35158 © HKSAR Government.
  // EPSG:2326 relative to the chart origin. Replace only complete individual matches.
  const rentalBlocks=[
    {"id":"nam-tai-house","name":"Nam Shan Estate · Nam Tai House","point":[-3357.53,11164.0],"detail":"Nam Tai House has 12 storeys. The approximate base-to-top height is 31.9 m. The model shows the surveyed outline without window details.","district":"station-9-12","csuid":"3576321712T20050430","outline":"M-3386,11199l12,6 19,-39 2,1 2,-5 6,3 16,-36 -11,-6 -19,37 -6,-3 -3,7 -2,-1 -16,32z","old":[[-3386,11199],[-3374,11205],[-3355,11166],[-3353,11167],[-3351,11162],[-3345,11165],[-3329,11129],[-3340,11123],[-3359,11160],[-3365,11157],[-3368,11164],[-3370,11163],[-3386,11195]],"height":319,"ring":[[-3370.559,11165.016],[-3369.459,11162.759],[-3367.61,11163.59],[-3364.44,11157.128],[-3358.769,11159.802],[-3342.087,11125.675],[-3341.27,11126.088],[-3339.926,11123.363],[-3328.533,11128.787],[-3330.052,11131.85],[-3329.155,11132.308],[-3344.926,11164.465],[-3350.344,11161.871],[-3352.699,11166.951],[-3354.509,11166.089],[-3371.921,11201.934],[-3372.527,11201.547],[-3374.033,11204.449],[-3386.056,11198.46],[-3384.73,11195.734],[-3385.337,11195.347]],"faces":[[0,20,19],[19,18,17],[16,15,14],[14,13,12],[9,11,10],[6,8,7],[6,5,4],[4,3,2],[2,1,0],[16,19,17],[0,16,14],[11,9,12],[8,6,9],[14,2,0],[19,16,0],[6,12,9],[12,6,4],[2,14,4],[12,4,14]]},
    {"id":"nam-fung-house","name":"Nam Shan Estate · Nam Fung House","point":[-3491.09,11299.17],"detail":"Nam Fung House has 11 storeys. The approximate base-to-top height is 26.6 m. The model shows the surveyed outline without window details.","district":"kowloon","csuid":"3562621569T20050430","outline":"M-3536,11286l3,1 0,2 79,38 7,-16 -82,-39z","old":[[-3536,11286],[-3533,11287],[-3533,11289],[-3454,11327],[-3447,11311],[-3529,11272]],"height":266,"ring":[[-3528.462,11271.49],[-3516.345,11277.37],[-3486.132,11292.012],[-3454.567,11307.257],[-3446.383,11311.225],[-3453.804,11326.748],[-3459.337,11324.086],[-3493.272,11307.788],[-3532.69,11288.675],[-3532.112,11287.403],[-3535.492,11285.751]],"faces":[[0,10,9],[1,8,7],[6,5,4],[7,3,2],[1,0,9],[3,7,6],[3,6,4],[8,1,9],[1,7,2]]},
    {"id":"nam-lok-house","name":"Nam Shan Estate · Nam Lok House","point":[-3460.17,11346.7],"detail":"Nam Lok House has 11 storeys. The approximate base-to-top height is 26.6 m. The model shows the surveyed outline without window details.","district":"kowloon","csuid":"3565821525T20050430","outline":"M-3470,11359l-30,-14 1,-4 -5,-3 -2,4 -5,-3 -5,9 42,21 1,-3 8,4 3,-5 2,0 28,-58 -10,-5z","old":[[-3470,11359],[-3500,11345],[-3499,11341],[-3504,11338],[-3506,11342],[-3511,11339],[-3516,11348],[-3474,11369],[-3473,11366],[-3465,11370],[-3462,11365],[-3460,11365],[-3432,11307],[-3442,11302]],"height":266,"ring":[[-3446.383,11311.225],[-3445.225,11308.858],[-3444.147,11306.63],[-3442.96,11304.176],[-3442.055,11302.318],[-3439.097,11303.8],[-3433.794,11306.337],[-3431.958,11307.19],[-3432.966,11309.023],[-3439.281,11322.129],[-3447.986,11340.172],[-3456.29,11357.349],[-3460.076,11365.212],[-3461.364,11364.585],[-3464.107,11370.209],[-3468.849,11367.924],[-3472.418,11366.191],[-3473.549,11368.508],[-3474.953,11367.803],[-3492.75,11359.24],[-3515.263,11348.365],[-3514.107,11345.821],[-3510.836,11339.001],[-3505.583,11341.613],[-3503.897,11338.127],[-3498.148,11340.959],[-3498.956,11342.687],[-3499.77,11344.426],[-3496.659,11345.908],[-3472.922,11357.334],[-3469.404,11359.067],[-3467.366,11354.691],[-3454.987,11329.09],[-3453.804,11326.748]],"faces":[[11,31,13],[19,29,28],[24,26,25],[26,24,23],[23,22,21],[27,20,19],[18,17,16],[13,15,14],[13,12,11],[1,8,2],[8,7,6],[5,4,3],[9,33,10],[13,31,30],[19,28,27],[26,23,27],[27,21,20],[29,18,16],[30,15,13],[32,10,33],[5,8,6],[2,5,3],[31,10,32],[21,27,23],[15,30,16],[0,8,1],[8,5,2],[18,29,19],[8,0,9],[29,16,30],[33,9,0],[10,31,11]]},
    {"id":"nam-yiu-house","name":"Nam Shan Estate · Nam Yiu House","point":[-3481.33,11193.59],"detail":"Nam Yiu House has 10 storeys. The approximate base-to-top height is 26.2 m. The model shows the surveyed outline without window details.","district":"kowloon","csuid":"3563021675T20050430","outline":"M-3478,11167l2,2 -3,6 -2,-1 -16,32 3,1 -3,7 -3,-2 -16,33 1,1 -2,3 13,6 18,-36 2,1 3,-6 -2,-1 16,-32 2,1 3,-6 -2,-1 16,-33 1,-3 -13,-7z","old":[[-3478,11167],[-3476,11169],[-3479,11175],[-3481,11174],[-3497,11206],[-3494,11207],[-3497,11214],[-3500,11212],[-3516,11245],[-3515,11246],[-3517,11249],[-3504,11255],[-3486,11219],[-3484,11220],[-3481,11214],[-3483,11213],[-3467,11181],[-3465,11182],[-3462,11176],[-3464,11175],[-3448,11142],[-3447,11139],[-3460,11132]],"height":262,"ring":[[-3459.763,11131.96],[-3446.753,11138.442],[-3448.207,11141.42],[-3447.499,11141.783],[-3458.797,11165.016],[-3463.482,11174.649],[-3461.752,11175.457],[-3464.867,11181.838],[-3466.6,11181.01],[-3482.245,11213.246],[-3480.752,11214.048],[-3483.663,11220.056],[-3485.234,11219.38],[-3500.914,11251.397],[-3501.292,11252.169],[-3502.077,11251.831],[-3503.687,11255.061],[-3511.275,11251.397],[-3516.421,11248.913],[-3514.836,11245.656],[-3515.543,11245.192],[-3499.535,11212.275],[-3496.977,11213.444],[-3493.964,11207.336],[-3496.52,11206.015],[-3480.85,11173.907],[-3478.268,11175.203],[-3475.098,11168.716],[-3477.781,11167.342],[-3476.646,11165.016],[-3461.799,11134.578],[-3461.116,11134.889]],"faces":[[31,30,29],[29,28,27],[26,25,24],[22,21,20],[19,18,17],[17,16,15],[15,14,13],[9,11,10],[5,7,6],[2,4,3],[31,1,0],[4,27,5],[26,24,23],[22,20,19],[19,17,15],[22,13,12],[11,9,12],[7,5,8],[31,4,2],[1,31,2],[9,22,12],[13,19,15],[8,23,9],[27,4,29],[4,31,29],[19,13,22],[5,26,8],[26,5,27],[22,9,23],[23,8,26]]},
    {"id":"nam-yat-house","name":"Nam Shan Estate · Nam Yat House","point":[-3390.81,11084.15],"detail":"Nam Yat House has 10 storeys. The approximate base-to-top height is 26 m. The model shows the surveyed outline without window details.","district":"kowloon","csuid":"3571921777T20050430","outline":"M-3440,11057l-1,2 -3,-2 -6,13 34,17 -1,2 7,4 1,-2 32,15 3,-5 10,6 5,-11 6,3 15,-33 0,-4 -13,-6 -18,36 -40,-18 1,-1z","old":[[-3440,11057],[-3441,11059],[-3444,11057],[-3450,11070],[-3416,11087],[-3417,11089],[-3410,11093],[-3409,11091],[-3377,11106],[-3374,11101],[-3364,11107],[-3359,11096],[-3353,11099],[-3338,11066],[-3338,11062],[-3351,11056],[-3369,11092],[-3409,11074],[-3408,11073]],"height":260,"ring":[[-3433.975,11060.12],[-3408.061,11072.468],[-3408.428,11073.504],[-3402.021,11076.414],[-3401.656,11075.58],[-3368.484,11091.6],[-3352.897,11058.313],[-3351.835,11058.812],[-3350.327,11055.828],[-3337.465,11062.124],[-3338.877,11065.16],[-3337.723,11065.737],[-3353.073,11098.488],[-3358.233,11096.009],[-3363.339,11106.841],[-3367.66,11104.738],[-3367.254,11103.848],[-3373.649,11100.792],[-3376.196,11106.068],[-3408.629,11090.602],[-3409.589,11092.469],[-3416.272,11089.176],[-3415.439,11087.308],[-3441.296,11074.996],[-3441.335,11074.977],[-3446.953,11072.302],[-3447.213,11072.179],[-3446.811,11071.398],[-3449.987,11069.764],[-3443.778,11057.272],[-3441.335,11058.349],[-3440.536,11058.702],[-3439.81,11057.339],[-3439.651,11057.415]],"faces":[[33,32,31],[28,30,29],[30,28,27],[27,26,25],[3,17,5],[19,21,20],[19,18,17],[16,15,14],[10,12,11],[7,9,8],[7,6,5],[5,4,3],[2,1,0],[0,33,31],[30,27,31],[27,25,24],[21,19,22],[16,14,13],[12,10,13],[9,7,10],[24,0,31],[31,27,24],[16,5,17],[5,16,13],[13,10,7],[23,0,24],[17,3,19],[13,7,5],[22,0,23],[2,19,3],[0,22,2],[19,2,22]]},
    {"id":"nam-wai-house","name":"Nam Shan Estate · Nam Wai House","point":[-3420.02,11125.46],"detail":"Nam Wai House has 11 storeys. The approximate base-to-top height is 29.5 m. The model shows the surveyed outline without window details.","district":"kowloon","csuid":"3569221741T20050430","outline":"M-3454,11099l-1,2 -3,-1 -6,12 3,3 74,37 1,-2 3,2 6,-13 -3,-1 1,-2z","old":[[-3454,11099],[-3455,11101],[-3458,11100],[-3464,11112],[-3461,11115],[-3387,11152],[-3386,11150],[-3383,11152],[-3377,11139],[-3380,11138],[-3379,11136]],"height":295,"ring":[[-3450.896,11100.575],[-3441.335,11105.269],[-3428.587,11111.528],[-3410.479,11120.419],[-3378.958,11135.895],[-3379.752,11137.569],[-3376.606,11139.029],[-3382.748,11151.746],[-3385.963,11150.265],[-3386.577,11151.582],[-3428.58,11130.951],[-3431.172,11129.678],[-3436.295,11127.161],[-3441.335,11124.686],[-3461.081,11114.987],[-3460.509,11113.826],[-3463.646,11112.144],[-3457.436,11099.549],[-3454.246,11101.003],[-3453.364,11099.363]],"faces":[[0,19,18],[18,17,16],[15,14,13],[9,3,10],[3,9,8],[5,7,6],[5,4,3],[13,2,1],[15,0,18],[18,16,15],[2,13,12],[2,11,10],[7,5,8],[10,3,2],[0,15,1],[2,12,11],[3,8,5],[13,1,15]]},
    {"id":"nam-on-house","name":"Nam Shan Estate · Nam On House","point":[-3417.77,11246.7],"detail":"Nam On House has 12 storeys. The approximate base-to-top height is 32.2 m. The model shows the surveyed outline without window details.","district":"station-9-12","csuid":"3569921628T20050430","outline":"M-3394,11212l2,-3 -12,-6 -2,3 -2,0 -37,78 13,6 2,-3 1,1 37,-75z","old":[[-3394,11212],[-3392,11209],[-3404,11203],[-3406,11206],[-3408,11206],[-3445,11284],[-3432,11290],[-3430,11287],[-3429,11288],[-3392,11213]],"height":322,"ring":[[-3418.195,11267.419],[-3428.157,11287.742],[-3429.847,11286.934],[-3431.406,11290.216],[-3444.739,11283.813],[-3443.154,11280.505],[-3443.972,11280.127],[-3437.783,11267.419],[-3407.187,11205.498],[-3405.744,11206.223],[-3404.082,11202.943],[-3391.542,11209.019],[-3393.188,11212.344],[-3391.442,11213.225],[-3417.995,11267.034]],"faces":[[12,14,13],[12,11,10],[14,8,7],[7,6,5],[2,4,3],[2,1,0],[9,14,12],[12,10,9],[2,7,5],[4,2,5],[7,0,14],[8,14,9],[7,2,0]]},
    {"id":"nam-ming-house","name":"Nam Shan Estate · Nam Ming House","point":[-3308.73,11082.77],"detail":"Nam Ming House has 12 storeys. The approximate base-to-top height is 32 m. The model shows the surveyed outline without window details.","district":"station-9-12","csuid":"3580321792T20050430","outline":"M-3317,11074l2,1 -3,6 5,2 -17,35 0,4 11,5 2,-3 1,1 16,-33 -6,-3 2,-5 -2,-1 18,-39 -12,-6z","old":[[-3317,11074],[-3315,11075],[-3318,11081],[-3313,11083],[-3330,11118],[-3330,11122],[-3319,11127],[-3317,11124],[-3316,11125],[-3300,11092],[-3306,11089],[-3304,11084],[-3306,11083],[-3288,11044],[-3300,11038]],"height":320,"ring":[[-3299.114,11038.365],[-3287.467,11043.817],[-3288.968,11046.839],[-3288.24,11047.184],[-3305.242,11082.754],[-3303.141,11083.791],[-3305.431,11088.791],[-3299.735,11091.592],[-3311.896,11116.631],[-3313.735,11120.419],[-3315.77,11124.609],[-3316.834,11124.141],[-3318.186,11126.969],[-3329.374,11121.446],[-3328.914,11120.419],[-3328.221,11118.856],[-3329.165,11118.403],[-3312.524,11083.387],[-3317.789,11080.718],[-3314.928,11074.684],[-3317.08,11073.595],[-3311.896,11062.876],[-3301.173,11040.703],[-3300.418,11041.089]],"faces":[[23,22,21],[21,20,19],[19,18,17],[8,16,15],[14,13,12],[11,10,9],[8,7,6],[6,5,4],[21,3,2],[2,1,0],[4,21,19],[11,14,12],[15,9,8],[17,6,4],[23,2,0],[21,2,23],[14,11,15],[17,8,6],[3,21,4],[9,15,11],[4,19,17],[16,8,17]]},
    {"id":"man-chak-house","name":"Hing Man Estate · Man Chak House","point":[2896.85,18684.89],"detail":"Man Chak House has 44 storeys. The approximate base-to-top height is 117.5 m. The model shows the surveyed outline without window details.","district":"station-10-14","csuid":"4200814183T20050430","outline":"M2875,18673l-3,10 2,0 -1,4 9,1 0,-6 7,1 0,6 -4,-1 0,4 -2,0 1,3 -2,9 4,0 -1,3 8,2 4,-1 2,-8 -6,-1 0,-8 6,1 0,4 4,0 0,2 16,0 0,-6 2,-4 -1,-5 -8,0 0,6 -12,-1 1,-6 7,1 2,-7 -1,-7 2,0 0,-2 -4,0 0,-4 -12,0 -1,7 6,1 -1,8 -6,-1 0,-4 -3,0 -2,-2z","old":[[2875,18673],[2872,18683],[2874,18683],[2873,18687],[2882,18688],[2882,18682],[2889,18683],[2889,18689],[2885,18688],[2885,18692],[2883,18692],[2884,18695],[2882,18704],[2886,18704],[2885,18707],[2893,18709],[2897,18708],[2899,18700],[2893,18699],[2893,18691],[2899,18692],[2899,18696],[2903,18696],[2903,18698],[2919,18698],[2919,18692],[2921,18688],[2920,18683],[2912,18683],[2912,18689],[2900,18688],[2901,18682],[2908,18683],[2910,18676],[2909,18669],[2911,18669],[2911,18667],[2907,18667],[2907,18663],[2895,18663],[2894,18670],[2900,18671],[2899,18679],[2893,18678],[2893,18674],[2890,18674],[2888,18672]],"height":1175,"ring":[[2888.104,18671.974],[2890.236,18672.206],[2890.066,18673.647],[2893.755,18674.057],[2893.355,18677.467],[2899.449,18678.135],[2900.229,18670.652],[2894.232,18669.988],[2895.14,18662.241],[2900.111,18662.692],[2900.229,18661.331],[2901.578,18661.485],[2904.258,18661.795],[2904.153,18662.562],[2907.52,18662.963],[2907.15,18666.255],[2911.316,18666.739],[2911.108,18668.982],[2909.708,18668.826],[2908.977,18675.069],[2910.341,18675.266],[2909.912,18678.741],[2908.544,18678.576],[2908.151,18682.332],[2901.033,18681.63],[2900.229,18687.507],[2911.954,18688.733],[2912.626,18682.284],[2920.821,18683.089],[2920.294,18687.869],[2921.127,18687.944],[2920.781,18691.814],[2919.871,18691.716],[2919.211,18697.705],[2911.518,18696.903],[2911.399,18697.768],[2907.224,18697.28],[2907.108,18698.321],[2903.659,18697.888],[2903.875,18696.063],[2900.229,18695.678],[2899.358,18695.586],[2899.851,18691.471],[2893.908,18690.756],[2893.084,18698.485],[2898.934,18699.115],[2897.86,18708.072],[2893.89,18707.647],[2893.792,18708.347],[2891.354,18708.087],[2890.054,18707.949],[2890.133,18707.245],[2888.104,18707.028],[2885.873,18706.789],[2886.21,18703.66],[2882.422,18703.195],[2882.669,18701.167],[2883.839,18701.33],[2884.636,18694.788],[2883.44,18694.677],[2883.853,18691.279],[2884.971,18691.467],[2885.489,18687.69],[2888.104,18688.035],[2889.212,18688.181],[2889.903,18682.157],[2888.104,18681.957],[2882.593,18681.345],[2882.004,18687.405],[2873.487,18686.417],[2873.981,18682.361],[2872.837,18682.274],[2873.308,18678.015],[2874.477,18678.203],[2875.117,18672.117],[2883.127,18673.024],[2883.274,18671.448]],"faces":[[0,76,75],[75,74,73],[73,72,71],[70,69,68],[63,62,61],[61,60,59],[57,56,55],[54,53,52],[51,50,49],[49,48,47],[47,46,45],[42,41,40],[36,38,37],[36,35,34],[34,33,32],[29,31,30],[29,28,27],[24,23,22],[22,21,20],[18,17,16],[15,14,13],[13,12,11],[11,10,9],[9,8,7],[4,3,2],[2,1,0],[67,73,70],[73,71,70],[70,68,67],[64,63,61],[61,59,58],[57,55,54],[54,52,51],[51,49,47],[47,45,44],[42,40,39],[38,36,39],[26,32,29],[31,29,32],[29,27,26],[19,22,20],[18,16,15],[9,13,11],[6,9,7],[75,2,0],[73,67,75],[43,61,58],[44,57,54],[44,51,47],[26,36,34],[32,26,34],[5,22,19],[6,18,15],[6,13,9],[66,75,67],[57,44,58],[51,44,54],[36,26,39],[18,6,19],[13,6,15],[75,66,2],[43,58,44],[39,26,42],[5,19,6],[2,66,4],[61,43,64],[25,42,26],[22,5,24],[65,4,66],[64,43,65],[42,25,43],[4,24,5],[24,4,65],[65,43,25],[24,65,25]],"chartStyle":"shatin-tower"},
    {"id":"man-fu-house","name":"Hing Man Estate · Man Fu House","point":[2890.31,18571.89],"detail":"Man Fu House has 44 storeys. The approximate base-to-top height is 117.2 m. The model shows the surveyed outline without window details.","district":"siu-sai-wan","csuid":"4200314296T20050430","outline":"M2898,18553l0,-4 -4,-1 -8,2 0,8 6,0 0,8 -6,0 0,-4 -4,0 0,-2 -15,2 0,14 9,0 -1,-5 8,0 0,5 -4,0 -1,4 0,12 4,0 0,3 12,0 0,-9 -6,0 0,-7 6,0 0,4 4,0 0,2 8,-1 0,-2 7,0 0,-14 -8,0 0,6 -12,0 0,-5 8,0 1,-16z","old":[[2898,18553],[2898,18549],[2894,18548],[2886,18550],[2886,18558],[2892,18558],[2892,18566],[2886,18566],[2886,18562],[2882,18562],[2882,18560],[2867,18562],[2867,18576],[2876,18576],[2875,18571],[2883,18571],[2883,18576],[2879,18576],[2878,18580],[2878,18592],[2882,18592],[2882,18595],[2894,18595],[2894,18586],[2888,18586],[2888,18579],[2894,18579],[2894,18583],[2898,18583],[2898,18585],[2906,18584],[2906,18582],[2913,18582],[2913,18568],[2905,18568],[2905,18574],[2893,18574],[2893,18569],[2901,18569],[2902,18553]],"height":1172,"ring":[[2900.229,18552.358],[2902.581,18552.362],[2902.603,18554.547],[2901.302,18554.545],[2901.356,18560.839],[2902.691,18560.83],[2902.719,18564.513],[2901.436,18564.533],[2901.446,18568.172],[2900.229,18568.19],[2893.833,18568.285],[2893.879,18573.773],[2900.229,18573.706],[2905.6,18573.649],[2905.53,18567.782],[2913.575,18567.733],[2913.631,18572.213],[2914.779,18572.206],[2914.809,18575.996],[2913.679,18576.014],[2913.755,18582.01],[2912.543,18582.021],[2911.331,18582.031],[2910.073,18582.042],[2909.654,18582.046],[2906.013,18582.078],[2905.972,18583.161],[2901.957,18583.172],[2901.946,18584.214],[2900.229,18584.202],[2898.332,18584.19],[2898.294,18582.179],[2894.08,18582.172],[2894.049,18578.243],[2888.204,18578.269],[2888.204,18586.006],[2894.11,18585.941],[2894.18,18594.627],[2889.681,18594.658],[2889.698,18595.755],[2888.104,18595.775],[2886.067,18595.801],[2886.052,18594.912],[2882.132,18594.894],[2882.169,18591.747],[2878.529,18591.782],[2878.587,18588.966],[2879.478,18588.95],[2879.467,18583.214],[2878.526,18583.204],[2878.441,18579.548],[2879.408,18579.559],[2879.399,18575.904],[2883.064,18575.894],[2883.054,18570.209],[2875.902,18570.205],[2875.937,18575.942],[2867.411,18575.973],[2867.386,18571.481],[2866.292,18571.494],[2866.282,18567.89],[2867.377,18567.902],[2867.322,18561.658],[2875.289,18561.569],[2875.256,18560.046],[2882.027,18559.969],[2882.086,18561.493],[2886.285,18561.489],[2886.319,18565.195],[2888.104,18565.178],[2892.154,18565.139],[2892.048,18557.608],[2888.104,18557.658],[2886.227,18557.681],[2886.091,18549.66],[2888.104,18549.591],[2890.849,18549.497],[2890.812,18548.161],[2892.336,18548.134],[2894.756,18548.091],[2894.785,18549.107],[2898.408,18549.029],[2898.436,18552.355]],"faces":[[82,81,80],[80,79,78],[78,77,76],[72,75,74],[74,73,72],[68,67,66],[63,65,64],[63,62,61],[61,60,59],[58,57,56],[53,52,51],[51,50,49],[47,46,45],[44,43,42],[42,41,40],[40,39,38],[38,37,36],[33,32,31],[31,30,29],[29,28,27],[27,26,25],[19,24,23],[19,21,20],[16,18,17],[16,15,14],[9,8,7],[7,6,5],[3,2,1],[3,0,82],[76,80,78],[75,72,76],[65,63,66],[58,61,59],[58,56,55],[48,51,49],[47,45,44],[38,42,40],[35,38,36],[31,29,27],[21,19,22],[18,16,19],[16,14,13],[10,9,7],[7,5,4],[0,3,1],[71,80,76],[76,72,71],[55,66,63],[55,61,58],[34,51,48],[35,47,44],[35,42,38],[12,27,25],[23,22,19],[19,16,13],[70,7,4],[71,3,82],[80,71,82],[61,55,63],[47,35,48],[42,35,44],[27,12,31],[13,24,19],[31,12,33],[3,71,4],[4,71,70],[66,55,54],[34,48,35],[24,13,25],[33,11,34],[7,70,10],[66,54,68],[51,34,53],[12,25,13],[69,10,70],[68,54,69],[53,34,54],[11,33,12],[10,69,54],[54,34,11],[10,54,11]],"chartStyle":"shatin-tower"},
    {"id":"man-yat-house","name":"Hing Man Estate · Man Yat House","point":[2896.1,18780.85],"detail":"Man Yat House has 41 storeys. The approximate base-to-top height is 117.4 m. The model shows the surveyed outline without window details.","district":"station-10-14","csuid":"4200614088T20050430","outline":"M2896,18766l6,2 -3,7 -5,-2 1,-3 -4,-1 1,-2 -7,-2 0,2 -8,-2 -2,6 -1,-1 -1,8 8,3 1,-6 7,2 -1,6 -4,-1 -3,6 1,1 -2,6 -1,-1 -1,2 4,2 -1,3 3,2 8,1 3,-8 -6,-2 3,-7 5,1 -1,4 4,1 0,2 7,2 8,1 2,-6 1,1 1,-9 -8,-2 -1,6 -11,-4 1,-5 7,2 1,-4 2,1 1,-4 -2,0 2,-6 2,0 0,-2 -4,-1 1,-3 -5,-3 -5,0z","old":[[2896,18766],[2902,18768],[2899,18775],[2894,18773],[2895,18770],[2891,18769],[2892,18767],[2885,18765],[2885,18767],[2877,18765],[2875,18771],[2874,18770],[2873,18778],[2881,18781],[2882,18775],[2889,18777],[2888,18783],[2884,18782],[2881,18788],[2882,18789],[2880,18795],[2879,18794],[2878,18796],[2882,18798],[2881,18801],[2884,18803],[2892,18804],[2895,18796],[2889,18794],[2892,18787],[2897,18788],[2896,18792],[2900,18793],[2900,18795],[2907,18797],[2915,18798],[2917,18792],[2918,18793],[2919,18784],[2911,18782],[2910,18788],[2899,18784],[2900,18779],[2907,18781],[2908,18777],[2910,18778],[2911,18774],[2909,18774],[2911,18768],[2913,18768],[2913,18766],[2909,18765],[2910,18762],[2905,18759],[2900,18759]],"height":1174,"ring":[[2900.229,18758.61],[2903.493,18759.627],[2903.814,18758.488],[2905.445,18758.963],[2907.555,18759.576],[2907.323,18760.404],[2910.739,18761.479],[2909.741,18764.574],[2913.747,18765.836],[2913.035,18767.936],[2911.812,18767.557],[2909.917,18773.448],[2911.177,18773.814],[2910.136,18777.237],[2908.853,18776.848],[2907.79,18780.494],[2900.645,18778.238],[2900.229,18779.609],[2898.952,18783.819],[2900.229,18784.215],[2910.133,18787.288],[2911.92,18781.319],[2919.836,18783.686],[2918.39,18788.317],[2919.334,18788.624],[2918.222,18792.249],[2917.253,18791.96],[2915.472,18797.669],[2914.485,18797.369],[2913.193,18796.977],[2911.804,18796.556],[2911.072,18796.334],[2907.794,18795.339],[2907.508,18796.287],[2903.696,18795.104],[2903.415,18795.957],[2900.229,18794.973],[2900.229,18794.818],[2900.764,18793.07],[2900.229,18792.904],[2896.464,18791.73],[2897.627,18788.027],[2892.177,18786.268],[2889.875,18793.64],[2895.315,18795.389],[2892.748,18803.562],[2888.876,18802.271],[2888.41,18803.52],[2888.104,18803.429],[2884.611,18802.385],[2884.85,18801.499],[2881.147,18800.29],[2882.125,18797.128],[2878.573,18796.048],[2879.284,18794.0],[2880.427,18794.291],[2882.225,18788.372],[2881.211,18788.056],[2882.297,18784.336],[2883.311,18784.678],[2884.393,18781.364],[2888.104,18782.528],[2889.877,18776.896],[2888.104,18776.336],[2882.841,18774.671],[2881.096,18780.338],[2873.004,18777.81],[2874.22,18773.864],[2873.104,18773.496],[2874.215,18769.853],[2875.356,18770.221],[2877.156,18764.2],[2885.07,18766.7],[2885.636,18764.765],[2888.104,18765.556],[2892.094,18766.834],[2891.62,18768.369],[2895.388,18769.608],[2894.362,18772.881],[2899.828,18774.594],[2900.229,18773.357],[2902.097,18767.603],[2900.229,18767.002],[2896.574,18765.825],[2898.96,18758.214]],"faces":[[0,84,83],[5,81,7],[16,78,17],[78,77,76],[76,75,74],[74,73,72],[72,71,70],[70,69,68],[67,66,65],[17,78,62],[61,60,59],[59,58,57],[55,54,53],[52,51,50],[50,49,48],[48,47,46],[46,45,44],[41,40,39],[34,37,36],[36,35,34],[34,33,32],[26,30,29],[28,27,26],[26,25,24],[23,22,21],[41,18,42],[16,15,14],[11,13,12],[10,9,8],[7,6,5],[5,4,3],[3,2,1],[82,0,83],[72,76,74],[67,70,68],[67,65,64],[56,59,57],[55,53,52],[46,50,48],[46,44,43],[41,39,38],[37,34,38],[30,26,31],[29,28,26],[26,24,23],[23,21,20],[13,11,14],[10,8,7],[1,5,3],[0,82,1],[63,76,72],[64,70,67],[42,59,56],[43,55,52],[43,50,46],[20,34,32],[20,31,26],[26,23,20],[80,14,11],[81,10,7],[81,1,82],[70,64,72],[55,43,56],[50,43,52],[34,20,38],[31,20,32],[10,81,11],[1,81,5],[63,72,64],[42,56,43],[19,38,20],[80,11,81],[76,63,78],[59,42,61],[38,19,41],[79,14,80],[62,78,63],[61,42,62],[18,41,19],[14,79,16],[18,62,42],[78,16,79],[17,62,18]],"chartStyle":"shatin-tower"},
    {"id":"wan-hang-house","name":"Wan Tau Tong Estate · Wan Hang House","point":[-3979.16,-711.85],"detail":"Wan Hang House has 35 storeys. The approximate base-to-top height is 98.7 m. The model shows the surveyed outline without window details.","district":"taiPo","csuid":"3515533602T20050430","outline":"M-3955,-741l-1,2 -1,-2 -19,16 -12,3 -23,-8 -1,2 -1,-1 -4,11 1,3 30,10 5,29 3,1 11,-2 2,-2 -6,-29 25,-21 -2,-2 1,-2z","old":[[-3955,-741],[-3956,-739],[-3957,-741],[-3976,-725],[-3988,-722],[-4011,-730],[-4012,-728],[-4013,-729],[-4017,-718],[-4016,-715],[-3986,-705],[-3981,-676],[-3978,-675],[-3967,-677],[-3965,-679],[-3971,-708],[-3946,-729],[-3948,-731],[-3947,-733]],"height":987,"ring":[[-3947.373,-732.581],[-3946.459,-731.584],[-3947.665,-730.451],[-3946.248,-728.771],[-3970.486,-707.905],[-3964.943,-678.611],[-3966.929,-678.239],[-3966.579,-676.944],[-3978.165,-674.714],[-3978.439,-676.136],[-3980.399,-675.764],[-3985.994,-704.804],[-4016.071,-715.238],[-4015.477,-717.137],[-4016.951,-717.575],[-4013.085,-728.743],[-4011.891,-728.306],[-4011.323,-730.13],[-3988.283,-722.087],[-3975.423,-724.565],[-3966.396,-732.581],[-3957.028,-740.899],[-3955.707,-739.374],[-3954.537,-740.39]],"faces":[[0,23,22],[22,21,20],[18,17,16],[13,15,14],[13,12,11],[11,10,9],[6,8,7],[6,5,4],[20,3,2],[2,1,0],[2,22,20],[15,13,16],[8,6,9],[22,2,0],[4,20,19],[16,13,18],[9,6,11],[3,20,4],[18,13,11],[11,6,4],[11,19,18],[19,11,4]],"chartStyle":"shatin-tower"},
    {"id":"wan-lam-house","name":"Wan Tau Tong Estate · Wan Lam House","point":[-3735.87,-779.47],"detail":"Wan Lam House has 35 storeys. The approximate base-to-top height is 98 m. The model shows the surveyed outline without window details.","district":"taiPo","csuid":"3537533647T20050430","outline":"M-3735,-770l26,15 8,-11 -2,-1 2,-2 -26,-15 0,-32 -13,-1 0,2 -3,0 0,15 -2,2 0,11 -2,4 -9,5 -1,3 -14,8 6,12 1,-1 1,2z","old":[[-3735,-770],[-3709,-755],[-3701,-766],[-3703,-767],[-3701,-769],[-3727,-784],[-3727,-816],[-3740,-817],[-3740,-815],[-3743,-815],[-3743,-800],[-3745,-798],[-3745,-787],[-3747,-783],[-3756,-778],[-3757,-775],[-3771,-767],[-3765,-755],[-3764,-756],[-3763,-754]],"height":980,"ring":[[-3762.72,-753.901],[-3763.541,-755.406],[-3765.031,-754.551],[-3770.716,-764.93],[-3769.616,-765.581],[-3770.447,-767.165],[-3756.734,-775.036],[-3756.336,-777.6],[-3746.683,-783.132],[-3744.624,-786.906],[-3744.526,-798.317],[-3742.611,-799.424],[-3742.535,-815.333],[-3740.289,-815.342],[-3740.313,-816.692],[-3728.685,-816.747],[-3728.713,-815.393],[-3726.912,-815.389],[-3726.962,-783.417],[-3701.384,-768.39],[-3702.413,-766.618],[-3701.019,-765.796],[-3706.858,-755.793],[-3708.253,-756.487],[-3709.179,-754.917],[-3734.961,-769.894]],"faces":[[25,24,23],[20,22,21],[20,19,18],[11,17,16],[16,15,14],[13,12,11],[11,10,9],[8,7,6],[6,5,4],[1,3,2],[6,0,25],[22,20,23],[13,16,14],[3,1,4],[23,20,25],[11,16,13],[4,1,6],[25,20,18],[17,11,18],[0,6,1],[8,25,18],[18,11,9],[25,8,6],[18,9,8]],"chartStyle":"shatin-tower"},
    {"id":"wan-loi-house","name":"Wan Tau Tong Estate · Wan Loi House","point":[-3682.07,-835.1],"detail":"Wan Loi House has 35 storeys. The approximate base-to-top height is 98.2 m. The model shows the surveyed outline without window details.","district":"taiPo","csuid":"3543033701T20050430","outline":"M-3674,-800l0,-30 27,-16 -1,-1 2,-1 -6,-11 -27,14 -6,0 -27,-14 -6,10 0,3 28,16 0,30z","old":[[-3674,-800],[-3674,-830],[-3647,-846],[-3648,-847],[-3646,-848],[-3652,-859],[-3679,-845],[-3685,-845],[-3712,-859],[-3718,-849],[-3718,-846],[-3690,-830],[-3690,-800]],"height":982,"ring":[[-3687.987,-798.654],[-3687.902,-800.0],[-3689.938,-800.013],[-3689.877,-829.723],[-3717.584,-845.932],[-3716.581,-847.629],[-3717.95,-848.476],[-3711.958,-858.503],[-3710.69,-857.784],[-3709.713,-859.379],[-3684.971,-844.942],[-3679.221,-844.983],[-3654.297,-859.163],[-3653.391,-857.633],[-3652.038,-858.412],[-3646.073,-848.082],[-3647.528,-847.329],[-3646.622,-845.671],[-3674.074,-829.981],[-3674.238,-800.094],[-3676.045,-800.029],[-3676.054,-798.656]],"faces":[[1,21,20],[20,19,18],[18,17,16],[16,15,14],[13,12,11],[10,9,8],[8,7,6],[5,4,3],[3,2,1],[21,1,0],[13,16,14],[5,8,6],[3,1,20],[11,16,13],[8,5,10],[3,20,18],[16,11,18],[10,5,3],[10,18,11],[18,10,3]],"chartStyle":"shatin-tower"}
  ];
  function rentalShell(east,south,height,base){
    if(!(east>=-3540&&east<=-3280&&south>=11030&&south<=11380)&&
       !(east>=2850&&east<=2940&&south>=18530&&south<=18830)&&
       !(east>=-4050&&east<=-3590&&south>=-900&&south<=-650))return;
    return rentalBlocks.find(b=>b.height===Math.round(height/.0022)&&base.length===b.old.length&&
      b.old.every(([x,z],i)=>Math.round(base[i][0]/.022)===x&&Math.round(base[i][2]/.022)===z));
  }
  const {trails,sites,peaks}=HarbourOutdoorData;
  const groundStyles={
    ground:{fill:'#90a18a',lift:.010},
    track:{fill:'#bd755c',lift:.020},
    pitch:{fill:'#71a578',lift:.028},
    swimming_pool:{fill:'#5eb8c3',lift:.030}
  };
  const trailInk=['#a44922','#554a9b'];
  const key=name=>'outdoor-'+name.toLowerCase().replaceAll(' ','-');
  const places={};
  const groups=[];
  const northNotes={
    'Lo Wu':'The Shenzhen River curves past Lo Wu, north of Sheung Shui. Surveyed roofs stand beside Lo Wu Station, on the Hong Kong side of the river. North of the mapped boundary, OpenStreetMap building outlines fill a short stretch of this illustrative frame. They are not an official Shenzhen or border product.',
    'Lok Ma Chau':'Follow the river west from Lok Ma Chau towards the fish ponds and Deep Bay.',
    'Sha Tau Kok':'The eastern end of the land boundary meets Starling Inlet at Sha Tau Kok.',
    'Sheung Shui':'Sheung Shui lies between Tolo Harbour and the Shenzhen River.'
  };
  const districts=[
    {name:'Central',point:[-4658,16600],bearing:178,detail:'Two International Finance Centre stands by the ferry piers. The smaller blocks to its south run up the hillside.'},
    {name:'Admiralty',point:[-4068,17297],bearing:175,detail:'Look inland from the harbour towards the offices and podiums around Pacific Place.'},
    {name:'Wan Chai',point:[-3189,17182],bearing:175,detail:'Central Plaza rises behind the low waterfront buildings of the Convention and Exhibition Centre.'},
    {name:'Quarry Bay',point:[853,16349],bearing:155,detail:'One Taikoo Place and One Island East rise above the surrounding blocks in Quarry Bay.'},
    {name:'Tsim Sha Tsui',point:[-3739,15299],bearing:35,detail:'The Gateway towers line the western side of Tsim Sha Tsui above the Harbour City podiums.'},
    {name:'West Kowloon',point:[-4560,14598],bearing:25,detail:'The International Commerce Centre and the towers of The Cullinan stand above Kowloon Station.'},
    {name:'Kowloon Bay',point:[444,12768],bearing:50,detail:'Find the two Enterprise Square Five towers above the MegaBox podium.'},
    {name:'Kwun Tong',point:[2136,13603],bearing:35,detail:'The Millennium City buildings rise between Kwun Tong Road and the waterfront.'}
  ];
  const airport=[
    ...(typeof HarbourAirportPlaces==='undefined'?[]:HarbourAirportPlaces.airport),
    ...(typeof HarbourLantauVenues==='undefined'?[]:[HarbourLantauVenues.cargo]),
    {name:'Hong Kong International Airport',point:[-30000,13300],bearing:12,tilt:35,zoom:1.25,detailZoom:1.05,detail:'Watch aircraft arrive, taxi and take off on the three parallel runways at Chek Lap Kok.'},
    {name:'Terminal 1',point:[-28082,13336],bearing:335,tilt:47,detailZoom:3.2,detail:'Follow the branching passenger concourses west from the broad roof of Terminal 1.'},
    {name:'Terminal 2',point:[-27403,13118],bearing:200,detail:'Terminal 2 stands east of Airport Station, across the railway from Terminal 1.'},
    {name:'Sky Bridge',point:[-28126,13195],bearing:335,tilt:59,zoom:8,detailZoom:9,detail:'The glazed Sky Bridge links Terminal 1 and the T1 Satellite Concourse above a taxiway.'},
    {name:'T1 Satellite Concourse',point:[-28275,13023],bearing:335,tilt:50,detailZoom:5,detail:'Boarding bridges reach from the satellite concourse to aircraft stands on the apron.'},
    {name:'T1 Midfield Concourse',point:[-29546,13833],bearing:30,detail:'The long midfield passenger hall stands west of Terminal 1, between two runways.'},
    {name:'AsiaWorld-Expo',point:[-26911,12589],bearing:205,detail:'The exhibition halls sit beside the waterfront at the northeast end of the terminal area.'}
  ];
  const kowloon=[
    {name:'Sham Shui Po',point:[-4606,11528],bearing:30,detail:'The broad roof of Dragon Centre breaks up the narrow blocks of Sham Shui Po.'},
    {name:'Mong Kok',point:[-3708,12886],bearing:25,detail:'The Langham Place office tower rises above its shopping centre and the surrounding street blocks.'},
    {name:'Kowloon Park',point:[-3516,14922],bearing:40,tilt:46,detailZoom:5.1,
      detail:'Lawns, sports pitches and paths fill Kowloon Park.'},
    {name:'Yau Ma Tei',point:[-3636,13598],bearing:125,detail:'Yau Ma Tei Theatre sits among the low blocks of the fruit market, west of Nathan Road.'},
    {name:'Avenue of Stars',point:[-2934,15594],bearing:30,tilt:48,detailZoom:5.4,
      detail:'A mapped pedestrian path follows the Avenue of Stars along the Tsim Sha Tsui waterfront.'},
    {name:'Tsim Sha Tsui Clock Tower',point:[-3600.425,15681.295],bearing:341,tilt:76,zoom:60,detailZoom:43,lookHeight:23,recreationSite:true,
      detail:'The Tsim Sha Tsui Clock Tower stands beside the Star Ferry pier.'},
    {name:'Hong Kong Cultural Centre',point:[-3536,15662],bearing:24,tilt:48,detailZoom:4.8,
      detail:'The Hong Kong Cultural Centre faces Victoria Harbour from the Tsim Sha Tsui waterfront.'},
    {name:'Hong Kong Museum of Art',point:[-3334,15687],bearing:28,tilt:48,detailZoom:5.2,
      detail:'The Hong Kong Museum of Art stands on the Tsim Sha Tsui waterfront, beside the Avenue of Stars.'},
    {name:'Salisbury Garden Phase II',point:[-3254,15622],bearing:26,tilt:46,detailZoom:5.6,
      detail:'Salisbury Garden Phase II is a mapped lawn on the Tsim Sha Tsui waterfront.'},
    {name:'Tsim Sha Tsui East Waterfront Podium Garden',point:[-2947,15369],bearing:18,tilt:48,detailZoom:5.6,
      detail:'The Tsim Sha Tsui East Waterfront Podium Garden is a mapped lawn on the east waterfront.'},
    {name:'Hung Hom',point:[-2312,14815],bearing:30,tilt:55,detailZoom:5,detail:'The Hong Kong Coliseum widens towards its roof beside Hung Hom Station.'},
    {name:'Kowloon City',point:[-1616,11738],bearing:35,detail:'The compact street blocks of Kowloon City meet the open grounds of Kowloon Walled City Park to the north.'},
    {name:'Kai Tak Sports Park',point:[-733,12511],bearing:335,tilt:53,detailZoom:4.5,detail:'The oval Kai Tak Stadium and its blue-purple exterior stand south of Kai Tak Arena.'}
  ];
  const island=[
    {name:'Causeway Bay',point:[-2131,17209],bearing:13,tilt:53,detailZoom:3.7,
      detail:'Hysan Place rises above the tram corridor. The twin towers of Times Square stand to its southwest.'},
    {name:'Victoria Park',point:[-1622,16906],bearing:335,tilt:38,detailZoom:5,
      detail:'Find the tennis courts and football pitches between the shopping streets of Causeway Bay and the typhoon shelter.'},
    {name:'Hong Kong Park',point:[-4433,17494],bearing:18,tilt:46,detailZoom:5.2,
      detail:'Follow the paths across the lawns and playgrounds of Hong Kong Park.'},
    {name:'Cyberport',point:[-7619,19285],bearing:110,tilt:55,detailZoom:4.4,
      detail:'The connected wings of Cyberport 3 step along the hillside behind The Arcade.'},
    {name:'Cyberport Waterfront Park',point:[-7573,19675],bearing:22,tilt:42,detailZoom:5,
      detail:'Follow the paths through the waterfront park, with the Cyberport campus uphill and the sea to the west.'},
    {name:'North Point',point:[-765,15957],bearing:160,tilt:53,detailZoom:4.6,
      detail:'Follow the tram tracks through the market on Chun Yeung Street, a few blocks inland from the ferry piers.'},
    {name:'North Point Ferry Piers',point:[-425,15635],bearing:170,tilt:44,detailZoom:5.4,
      detail:'The east and west passenger piers extend into Victoria Harbour beside the North Point promenade.'},
    {name:'Happy Valley',point:[-2330,18001],bearing:195,tilt:42,detailZoom:3.5,
      detail:'The racecourse wraps around the playing fields, with the grandstands along its western edge.'},
    {name:'Kennedy Town',point:[-7520,16511],bearing:220,tilt:52,detailZoom:4,
      detail:'Kennedy Town Swimming Pool fronts the harbour at the western end of the island’s tram district.'},
    {name:'Central and Western District Promenade',point:[-5638,16176],bearing:168,tilt:42,zoom:1.75,detailZoom:2.5,
      detail:'Mapped paths cross the separate waterfront parks of the Central and Western District Promenade.'},
    {name:'Sai Ying Pun Harbourfront Park',point:[-6487,16032],bearing:168,tilt:46,detailZoom:5.2,
      detail:'Follow the mapped paths across Sai Ying Pun Harbourfront Park.'},
    {name:'Western Wholesale Food Market Section',point:[-7008,16108],bearing:168,tilt:46,detailZoom:5.2,
      detail:'Mapped paths cross the Western Wholesale Food Market section of the promenade.'},
    {name:'Sheung Wan Section',point:[-5638,16176],bearing:80,tilt:48,detailZoom:5.2,
      detail:'Mapped paths cross the Sheung Wan section of the promenade, west of the Central piers.'},
    {name:'Central Section',point:[-4002,16849],bearing:168,tilt:46,detailZoom:5,
      detail:'The Central section faces the harbour beside Lung Wo Road. Tamar Park lies just inland.'},
    {name:'Hong Kong Observation Wheel',point:[-4403.5,16599],bearing:61,tilt:79,zoom:25,detailZoom:28,lookHeight:28,recreationSite:true,
      detail:'The 60-metre wheel stands beside Central Pier No. 9. Watch its 42 gondolas turn above the waterfront in 3D.'},
    {name:'Aberdeen',point:[-5460,20700],bearing:15,tilt:53,detailZoom:4,
      detail:'The low roofs of the wholesale fish market line the harbour below the taller blocks of Aberdeen.'}
  ];
  const westernTowns=[
    {name:'Yuen Long',point:[-18386,-1030],bearing:87,tilt:46,detailZoom:4.4,
      detail:'Follow the Light Rail along Castle Peak Road as it crosses the San Pui River in the town centre.'},
    {name:'Yuen Long Park',point:[-19068,-735],bearing:290,tilt:53,detailZoom:8,
      detail:'The red Aviary Pagoda rises above the park paths. Yuen Long Stadium lies just east of the hill.'},
    {name:'YOHO Mall',point:[-17331,-1050],bearing:136,tilt:55,detailZoom:4.2,
      detail:'The mall and residential towers cluster around Yuen Long Station at the eastern end of town.'},
    {name:'Tuen Mun',point:[-23447,4715],bearing:145,tilt:52,detailZoom:4.2,
      detail:'Find the low roof of Tuen Mun Town Hall beside the taller blocks of Tuen Mun Town Plaza.'},
    {name:'Tuen Mun Park',point:[-23781,4837],bearing:12,tilt:40,detailZoom:4.9,
      detail:'Follow the park paths around the lake, between the town centre and the Tuen Mun River.'},
    {name:'Tuen Mun Ferry Terminal',point:[-24562,7010],bearing:180,tilt:46,detailZoom:4.6,
      detail:'The pier projects into the harbour at the southern end of Tuen Mun, near the Light Rail terminus.'},
    {name:'Tin Shui Wai',point:[-20817,-2356],bearing:330,tilt:44,detailZoom:4,
      detail:'Tin Shui Wai Park sits among the Kingswood Villas towers. Trace the lakeside paths or look east to the sports ground.'},
    {name:'Kam Tin',point:[-14710,-617],bearing:25,tilt:46,detailZoom:5.3,
      detail:'Look down on the small roofs and narrow gaps between buildings in the old Kam Tin market.'},
    {name:'Tsuen Wan',point:[-9460,7360],bearing:165,tilt:45,detailZoom:4,
      detail:'Look from Tsuen Wan Park towards the waterfront, with Tsuen Wan Town Hall just inland.'},
    {name:'Tsing Yi',point:[-10212,8764],bearing:25,tilt:46,detailZoom:4.2,
      detail:'Follow the paths around the lake in Tsing Yi Park, then look east towards the waterfront towers.'}
  ];
  const shoreTowns=[
    {name:'Lake Ad Excellentiam',point:[545,2123],zoom:21,detailZoom:16,bearing:0,tilt:38,recreationSite:true,
      detail:'The Crooked Bridge crosses the east side of Chung Chi College’s lake. The Arched Bridge crosses its western arm.'},
    {name:'Pond of Virtue',point:[448,2141],zoom:35,detailZoom:24,bearing:0,tilt:38,recreationSite:true,
      detail:'The Pond of Virtue is the duck pond in the western corner of Lake Ad Excellentiam, beside the Lions Pavilion.'},
    {name:'Tai Po',point:[-3435,-1573],bearing:128,tilt:50,detailZoom:4.4,
      detail:'Surveyed roofs fill the streets between Tai Wo and Tai Po Market. Tai Po Waterfront Park faces the harbour.'},
    {id:'outdoor-ma-on-shan-town',name:'Ma On Shan',point:[2795,1150],bearing:200,tilt:48,detailZoom:4.4,
      detail:'Surveyed roofs fill the shore town between Heng On and Wu Kai Sha. Mapped paths still cross Ma On Shan Park and the promenade.'},
    {name:'Sha Tin',point:[-1444,5941],bearing:42,tilt:48,detailZoom:4.2,
      detail:'Surveyed blocks cover the town centre around New Town Plaza and Sha Tin Park, beyond the racecourse and City One.'},
    {name:'Sha Tin Park',point:[-1551,6131],bearing:70,tilt:46,detailZoom:5.2,
      detail:'Follow the paths through Sha Tin Park, beside the town centre and the Shing Mun River.'}
  ];
  const territory=typeof HarbourTerritoryDetail==='undefined'?{surveys:[],places:[]}:HarbourTerritoryDetail;
  const territoryPlaces=territory.places||[];
  const extra=group=>territoryPlaces.filter(place=>place.group===group);
  const kowloonTowns=[...kowloon,...extra('Kowloon')];
  const islandTowns=[...island,...extra('Hong Kong Island')];
  const ntTowns=[...westernTowns,...shoreTowns,...extra('New Territories')];
  const cableOverlay=typeof HarbourNgongPingCable==='undefined'?null:HarbourNgongPingCable;
  const outlyingTowns=[...extra('Outlying islands')];
  if(typeof HarbourAirportPlaces!=='undefined')outlyingTowns.push(HarbourAirportPlaces.citygate);
  if(cableOverlay?.place)outlyingTowns.push(cableOverlay.place);
  const shenzhenTowns=extra('Shenzhen');
  const detailedPlaces=[...districts,...airport,...kowloonTowns,...islandTowns,...ntTowns,...outlyingTowns,...shenzhenTowns];
  const districtNames=new Set(detailedPlaces.map(p=>p.name));
  const surveys=[
    {name:'cbd',bounds:[-6200,11600,2800,18300]},
    {name:'airport',bounds:[-30000,11700,-26600,14400]},
    {name:'kowloon',bounds:[-5700,10330,1177,15100]},
    {name:'shek-o-beach',bounds:[4514,22555,5064,23029]},
    {name:'island',bounds:[-8800,15400,750,21900]},
    {name:'yuen-long',bounds:[-22200,-4100,-13700,300]},
    {name:'tuen-mun',bounds:[-25800,2400,-22400,7500]},
    {name:'tsuen-wan',bounds:[-11500,6100,-7900,10100]}
  ];
  for(const survey of territory.surveys||[])surveys.push({name:survey.name,bounds:survey.bounds});
  const skylineDistricts=new Set(['cbd','kowloon','island','yuen-long','tuen-mun','tsuen-wan','tseung-kwan-o']);
  const skylineSurveys=surveys.filter(survey=>skylineDistricts.has(survey.name));
  const extensionFrame=territory.surveys?.find(survey=>survey.groundBounds)?.groundBounds;
  let districtLayer,parkLayer,extensionGrid;
  function decodeGround(packet){
    const {frame,cols,rows,step}=packet;
    const heights=new Float32Array(cols*rows);
    const bytes=atob(packet.decimetres),colours=atob(packet.rgb);
    if(bytes.length!==heights.length*2||colours.length!==heights.length*3)throw Error('Incomplete regional terrain');
    for(let i=0;i<heights.length;i++){
      const raw=bytes.charCodeAt(i*2)+256*bytes.charCodeAt(i*2+1);
      heights[i]=.12+.0029*((raw<<16)>>16);
    }
    const x0=frame[0]*.022,z0=frame[1]*.022,cell=step*.022;
    function height(x,z){
      const u=Math.min(cols-1,Math.max(0,(x-x0)/cell)),v=Math.min(rows-1,Math.max(0,(z-z0)/cell));
      const i=Math.min(cols-2,Math.floor(u)),j=Math.min(rows-2,Math.floor(v)),k=j*cols+i;
      const a=heights[k],b=heights[k+1],c=heights[k+cols],d=heights[k+cols+1];
      const dx=u-i,dz=v-j;
      return dx+dz<=1?a+(b-a)*dx+(c-a)*dz:d+(c-d)*(1-dx)+(b-d)*(1-dz);
    }
    function mesh(){
      const vertices=new Float32Array(cols*rows*7);
      for(let k=0;k<cols*rows;k++){
        vertices.set([x0+(k%cols)*cell,heights[k],z0+Math.floor(k/cols)*cell,
          colours.charCodeAt(3*k)/255,colours.charCodeAt(3*k+1)/255,colours.charCodeAt(3*k+2)/255,2.4],k*7);
      }
      const indices=new Uint16Array((rows-1)*(cols-1)*6);
      let n=0;
      for(let j=0;j<rows-1;j++)for(let i=0;i<cols-1;i++){
        const k=j*cols+i;
        indices.set([k,k+1,k+cols,k+1,k+cols+1,k+cols],n);
        n+=6;
      }
      return {vertices,indices};
    }
    return {x0,z0,step:cell,rows,cols,frame,height,mesh};
  }
  async function loadSurvey(survey,redraw){
    if(survey.data||survey.loading||Date.now()<survey.retryAfter)return;
    survey.loading=true;
    try{
      const source=document.getElementById('offline-'+survey.name);
      let packet;
      if(source?.textContent)packet=JSON.parse(source.textContent);
      else{
        const response=await fetch(survey.src||source.dataset.src);
        if(!response.ok)throw Error('Buildings unavailable');
        packet=await response.json();
      }
      if(!Array.isArray(packet.tiles)||!Array.isArray(packet.chart))throw Error('Incomplete building data');
      if(packet.ground)extensionGrid=decodeGround(packet.ground);
      if(survey.name==='station-9-9'&&typeof HarbourGreenHub!=='undefined')packet=HarbourGreenHub.withoutGeneric(packet);
      if(survey.name==='station-10-13'&&typeof HarbourFilmArchive!=='undefined')packet=HarbourFilmArchive.withoutGeneric(packet);
      if(survey.name==='tsuen-wan'&&typeof HarbourSamTungUk!=='undefined')packet=HarbourSamTungUk.replaceGeneric(packet);
      if(survey.name==='discovery-bay'&&packet.spaces&&typeof HarbourLantauVenues!=='undefined'){
        // The clipped aerial photograph supplies the course surface in both renderers.
        packet.spaces.areas=packet.spaces.areas.filter(([kind,rings])=>!HarbourLantauVenues.isGolfSurface(kind,rings));
      }
      survey.data=packet;
      survey.retryAfter=0;
    }catch{
      survey.retryAfter=Date.now()+5000;
    }finally{
      survey.loading=false;
    }
    redraw();
  }
  function loadDistrictsNear(x,z,margin,redraw){
    return Promise.all(surveys.map(survey=>{
      const [left,top,right,bottom]=survey.bounds;
      const extra=survey.name==='shenzhen-meisha'&&extensionFrame;
      const overGround=extra&&x>=extra[0]&&x<=extra[2]&&z>=extra[1]&&z<=extra[3];
      survey.near=overGround||(!survey.stationArea||margin<=2500)&&x+margin>=left&&x-margin<=right&&z+margin>=top&&z-margin<=bottom;
      if(!survey.near&&survey.stationArea&&survey.layer){
        survey.layer.remove();survey.podiums.remove();survey.layer=null;survey.podiums=null;
      }
      if(survey.near){
        survey.skylineOnly=false;
        return loadSurvey(survey,redraw);
      }
    }));
  }
  // A ridge or harbour camera can see a town well beyond its local footprint.
  // Request one visible district at a time without changing the chart's local selection.
  function loadSkylineAhead(x,z,s,c,reach,redraw){
    if(skylineSurveys.some(survey=>survey.loading))return;
    for(const fraction of [.45,.85]){
      const distance=reach*fraction,margin=350+distance*.27;
      const east=x+s*distance,south=z-c*distance;
      const match=skylineSurveys.find(survey=>{
        if(survey.data||survey.near||Date.now()<survey.retryAfter)return false;
        const [left,top,right,bottom]=survey.bounds;
        return east+margin>=left&&east-margin<=right&&south+margin>=top&&south-margin<=bottom;
      });
      if(match){
        match.skylineOnly=true;
        return loadSurvey(match,redraw);
      }
    }
  }
  const spaceStyles={
    park:{ink:'#96b694',lift:.045}, grounds:{ink:'#7f9a55',lift:.040},
    beach:{ink:'#e4d2a4',lift:.046}, racecourse:{ink:'#9caa78',lift:.060},
    tennis:{ink:'#6497a6',lift:.072}, pitch:{ink:'#72a680',lift:.071},
    hardcourt:{ink:'#be8d76',lift:.072}, pier:{ink:'#bda987',lift:.17},
    breakwater:{ink:'#9d9c88',lift:.09},
    water:{ink:'#6baeb6',lift:.062}, 'running-track':{ink:'#c9876c',lift:.066},
    reserve:{ink:'#9aaf90',lift:.028}, wetland:{ink:'#7c9874',lift:.036},
    mud:{ink:'#c2b48a',lift:.034}, hide:{ink:'#8d7358',lift:.074},
    path:{ink:'#e3d4b3',lift:.078,width:3.5}, tram:{ink:'#84624b',lift:.085,width:5},
    'light-rail':{ink:'#85644e',lift:.088,width:3},
    'court-line':{ink:'#eef1e1',lift:.081,width:.55}
  };
  function drawPublicChart(spaces,name){
    const ns='http://www.w3.org/2000/svg';
    const ground=document.createElementNS(ns,'g');
    ground.setAttribute('class','public-spaces');
    ground.setAttribute('data-district',name);
    paintSpaces(ground,[...spaces.areas,...spaces.paths]);
    (parkLayer||districtLayer).before(ground);
  }
  function drawDistrictChart(){
    const ns='http://www.w3.org/2000/svg';
    for(const survey of surveys){
      if(!survey.data||survey.layer||survey.skylineOnly||(survey.stationArea&&!survey.near))continue;
      if(survey.data.ground){
        const {frame:[x,z,right,bottom],image}=survey.data.ground;
        const tile=document.createElementNS(ns,'image');
        for(const [key,value] of Object.entries({x,y:z,width:right-x,height:bottom-z,href:image,preserveAspectRatio:'none'}))
          tile.setAttribute(key,value);
        document.getElementById('northern-map').prepend(tile);
      }
      if(survey.data.spaces)drawPublicChart(survey.data.spaces,survey.name);
      const layer=document.createElementNS(ns,'g'),podiums=document.createElementNS(ns,'g');
      layer.setAttribute('data-survey',survey.name);
      const temple=survey.name==='cheung-chau'&&typeof HarbourYukHuiTemple!=='undefined'
        ?HarbourYukHuiTemple.replace(survey.data.chart):null;
      const theatre=survey.name==='yuen-long'&&typeof HarbourYuenLongTheatre!=='undefined'
        ?HarbourYuenLongTheatre.replace(survey.data.chart):null;
      const zeroCarbon=survey.name==='cbd'&&typeof HarbourZeroCarbonPark!=='undefined'
        ?HarbourZeroCarbonPark.replace(survey.data.chart):null;
      const cityHall=survey.name==='cbd'&&typeof HarbourCityHallLowBlock!=='undefined'
        ?HarbourCityHallLowBlock.replace(zeroCarbon?.chart??survey.data.chart):null;
      if(cityHall?.matched)HarbourCityHallLowBlock.draw(layer,chartElement);
      const stoneHouses=survey.name==='kowloon'&&typeof HarbourStoneHouses!=='undefined'
        ?HarbourStoneHouses.replace(survey.data.chart):null;
      if(stoneHouses?.matched)HarbourStoneHouses.draw(layer,chartElement);
      // Paint the main outline before the untouched adjoining podium path.
      const rentals=rentalBlocks.filter(b=>b.district===survey.name);
      if(zeroCarbon?.park)HarbourZeroCarbonPark.draw(podiums,chartElement);
      for(const [style,d] of stoneHouses?.chart??cityHall?.chart??zeroCarbon?.chart??theatre?.chart??temple?.chart??survey.data.chart){
        const path=document.createElementNS(ns,'path');
        let rest=d;
        for(const b of rentals){
          if(style!==(b.chartStyle??'shatin-low'))continue;
          if(!rest.includes(b.outline))continue;
          rest=rest.replace(b.outline,'');
          const block=chartElement('path',{'data-rental':b.id,d:'M'+b.ring.join('L')+'Z',
            fill:'#9bc5bc',stroke:'#295d5b','stroke-width':1.2},layer);
          chartElement('title',{},block).textContent=b.name;
        }
        path.setAttribute('class',style);path.setAttribute('d',HarbourLuiSengChun.chart(survey.name,style,rest));
        (style==='shatin-podium'||style==='harbour-podium'?podiums:layer).appendChild(path);
      }
      if(survey.name==='cbd')for(const key of ['boc','hsbc']){
        const lines=document.createElementNS(ns,'path');
        lines.setAttribute('class','central-roof-outline');
        lines.setAttribute('d',HarbourCentralTowers.chart(key));
        layer.appendChild(lines);
      }
      for(const d of HarbourRankedTowers.chart(survey.name)){
        const lines=document.createElementNS(ns,'path');
        lines.setAttribute('class','central-roof-outline ranked-roof');
        lines.setAttribute('d',d);
        layer.appendChild(lines);
      }
      if(temple?.temple)HarbourYukHuiTemple.draw(layer,chartElement);
      if(theatre?.theatre)HarbourYuenLongTheatre.draw(layer,chartElement);
      if(survey.data.samTungUk)HarbourSamTungUk.chart(layer,chartElement);
      function chartElement(tag,attributes,parent){
        const node=document.createElementNS(ns,tag);
        for(const [k,v] of Object.entries(attributes))node.setAttribute(k,v);
        parent.appendChild(node);
        return node;
      }
      // A late-arriving podium can extend underneath a tower in another packet.
      districtLayer.prepend(podiums);districtLayer.appendChild(layer);
      survey.podiums=podiums;survey.layer=layer;
    }
  }
  function group(label,features,zoom,detailZoom,describe){
    const options=[];
    for(const f of features){
      const id=f.id||key(f.name);
      places[id]={name:f.name,x:50+f.point[0]/87,y:50+f.point[1]/58,zoom:f.zoom??zoom,
        detailZoom:f.detailZoom??detailZoom,airport:label==='Airport',bearing:f.bearing,tilt:f.tilt,detail:describe(f)};
      if(f.park)places[id].urbanPark=f.park;
      if(Number.isFinite(f.lookHeight))places[id].lookHeight=f.lookHeight;
      if(f.recreationSite)places[id].recreationSite=true;
      if(f.chartOnly)places[id].chartOnly=true;
      if(Number.isFinite(f.groundMetres))places[id].groundMetres=f.groundMetres;
      options.push([id,f.name]);
    }
    groups.push({label,options});
  }
  const regionNotes={
    'Hong Kong Island':'Victoria Harbour lies to the north of Hong Kong Island. Stanley faces the South China Sea.',
    'Kowloon':'Follow the Kowloon waterfront from Tsim Sha Tsui in the west towards Kwun Tong in the east.',
    'New Territories':'The New Territories stretch from Tuen Mun in the west to the sheltered bays of Sai Kung in the east.',
    'Outlying islands':'Lantau, Cheung Chau and Lamma lie west of Hong Kong Island. Po Toi lies to its southeast and Tung Ping Chau is in Mirs Bay.'
  };
  const tungEast=typeof HarbourTungEast!=='undefined'?HarbourTungEast:null;
  const blake=typeof HarbourBlakePier!=='undefined'?HarbourBlakePier:null;
  const cityParks=typeof HarbourUrbanParks!=='undefined'?HarbourUrbanParks:null;
  const b=FlightView.bounds;
  places['hong-kong']={name:'All Hong Kong',overview:true,x:(b.west+b.east)/2,y:(b.north+b.south)/2,
    zoom:FlightView.overviewZoom,detailZoom:FlightView.overviewZoom,
    detail:'Explore Hong Kong Island, Kowloon, the New Territories and the outlying islands. Choose a place to look closer.'};
  group('Public rental housing',[{id:'nam-shan-estate',name:'Nam Shan Estate',point:[-3410,11202],zoom:12,detailZoom:16,bearing:25,tilt:51,recreationSite:true,detail:'Eight rental blocks. The outlines and approximate heights are from the Lands Department. Wall colours are illustrative.'},...rentalBlocks.slice(0,8).map(({id,name,point,detail})=>
    ({id,name,point,detail,zoom:28,detailZoom:40,bearing:25,tilt:49,recreationSite:true})),
    {id:'hing-man-estate',name:'Hing Man Estate',point:[2895,18680],zoom:7,detailZoom:8,bearing:90,tilt:54,recreationSite:true,
      detail:'Three rental blocks. The outlines and approximate heights are from the Lands Department. Wall colours are illustrative.'},...rentalBlocks.slice(8,11).map(({id,name,point,detail})=>
    ({id,name,point,detail,zoom:14,detailZoom:20,bearing:90,tilt:54,recreationSite:true}))],12,16,f=>f.detail);
  group('Public housing · TPS',[
    {id:'wan-tau-tong-estate',name:'Wan Tau Tong Estate',point:[-3828,-776],zoom:7,detailZoom:8,bearing:0,tilt:54,recreationSite:true,
      detail:'The Housing Authority lists Wan Tau Tong Estate under the Tenants Purchase Scheme. The three models show building exteriors only. Wall colours are illustrative.'},...rentalBlocks.slice(11).map(({id,name,point,detail})=>
    ({id,name,point,detail,zoom:14,detailZoom:20,bearing:0,tilt:54,recreationSite:true}))],12,16,f=>f.detail);
  group('Business districts',districts,6,3.5,f=>f.detail);
  group('Airport',airport,6,3.5,f=>f.detail);
  for(const [region,features] of Object.entries(HarbourNorth.regions)){
    const regional=features.filter(p=>!districtNames.has(p.name));
    if(region==='Kowloon'){
      regional.push(...kowloonTowns.map(p=>({zoom:6,detailZoom:3.5,...p})));
      if(typeof HarbourZeroCarbonPark!=='undefined')regional.push(HarbourZeroCarbonPark.place);
      if(typeof HarbourStoneHouses!=='undefined')regional.push(HarbourStoneHouses.place);
    }
    if(region==='Hong Kong Island'){
      regional.push(...islandTowns.map(p=>({zoom:6,...p})));
      if(typeof HarbourCityHallLowBlock!=='undefined')regional.push(HarbourCityHallLowBlock.place);
    }
    if(region==='New Territories'){
      regional.push(...ntTowns.map(p=>({zoom:6,...p})));
      // AFCD CSDI nature trail 84 (nat_5), common start/finish; see docs/recreation-sites.md.
      regional.push({id:'brides-pool-nature-trail',name:"Bride's Pool Nature Trail (Start and Finish)",point:[3294.17,-7532.97],
        zoom:24,detailZoom:24,chartOnly:true,
        detail:"The Agriculture, Fisheries and Conservation Department identifies this as both the start and finish of the trail. The marker does not show the waterfall."});
      if(typeof HarbourYuenLongTheatre!=='undefined')regional.push(HarbourYuenLongTheatre.place);
      if(typeof HarbourOldTaiPoRailwayStation!=='undefined')regional.push(HarbourOldTaiPoRailwayStation.place);
      if(typeof HarbourSheungYiu!=='undefined')regional.push(HarbourSheungYiu.place);
      if(typeof HarbourTangChungLing!=='undefined')regional.push(HarbourTangChungLing.place);
    }
    if(region==='Outlying islands'){
      regional.push(...outlyingTowns.map(p=>({zoom:6,...p})));
      if(typeof HarbourNamShan!=='undefined')regional.push(HarbourNamShan.place);
      if(typeof HarbourYukHuiTemple!=='undefined')regional.push(HarbourYukHuiTemple.place);
    }
    group(region,regional,1.25,1.25,p=>p.detail||regionNotes[region]);
  }
  const civic=typeof HarbourCivic==='undefined'?null:HarbourCivic;
  if(civic)group('Civic landmarks',[...civic.sites,...(typeof HarbourRecreation==='undefined'?[]:HarbourRecreation.heritageSites)]
    .map(site=>({...site,recreationSite:true})),24,16,f=>f.detail);
  const stadiums=typeof HarbourStadiums==='undefined'?null:HarbourStadiums;
  if(typeof HarbourRecreation!=='undefined'){
    group('Recreation grounds, beaches and waterfronts',HarbourRecreation.sites,12,9,f=>f.detail);
    group('Harbour crossings',HarbourRecreation.crossingSites,5,5,f=>f.detail);
    for(const site of [...HarbourRecreation.sites,...HarbourRecreation.crossingSites])places[site.id].recreationSite=true;
    places['western-harbour-crossing'].crossingOverview=true;
    // Keep old bookmarks to the Central Section centred on the detailed grounds.
    const sheungWan=places['outdoor-sheung-wan-section'];
    if(sheungWan)Object.assign(sheungWan,{...places['sheung-wan-promenade'],name:sheungWan.name,detail:sheungWan.detail});
    const legacy=places['outdoor-central-section'];
    if(legacy)Object.assign(legacy,{...places['central-promenade'],name:legacy.name,detail:legacy.detail});
  }
  if(typeof HarbourTsingYiTerminals!=='undefined'){
    group('Tsing Yi oil terminals',HarbourTsingYiTerminals.sites,5,4.8,f=>f.detail);
    for(const site of HarbourTsingYiTerminals.sites)Object.assign(places[site.id],{recreationSite:true,overview:true});
  }
  if(stadiums){
    group('Stadiums',stadiums.sites,16,12,f=>f.detail);
    for(const site of stadiums.sites)places[site.id].stadium=site.id;
  }
  if(cityParks){
    group('Park close-ups',cityParks.places,13,10,f=>f.detail);
    const newParks=Object.entries(cityParks.parks).filter(([,park])=>!places[park.overview]);
    if(newParks.length)group('City parks',newParks.map(([key,park])=>({
      id:park.overview,name:park.name,point:park.point,park:key,detail:park.note
    })),8,7,f=>f.detail);
    for(const [parkKey,park] of Object.entries(cityParks.parks)){
      const p=places[park.overview];
      if(p)Object.assign(p,{urbanPark:parkKey,x:50+park.point[0]/87,y:50+park.point[1]/58,detail:park.note,
        bearing:park.bearing,zoom:park.overviewZoom??8,detailZoom:park.overviewDetailZoom??7,tilt:30});
    }
  }
  if(shenzhenTowns.length)group('Shenzhen',shenzhenTowns.map(p=>({zoom:6,...p})),6,4.6,p=>p.detail);
  if(cableOverlay&&cableOverlay.tungChungDetail&&places['outdoor-tung-chung'])
    places['outdoor-tung-chung'].detail=cableOverlay.tungChungDetail;
  if(territory.notes)Object.assign(northNotes,territory.notes);
  const lake=typeof HarbourNorthDistrictLake==='undefined'?null:HarbourNorthDistrictLake;
  group('Northern New Territories',[...HarbourNorth.places,...(lake?[lake.place]:[])],3,3.5,f=>f===lake?.place?f.detail:northNotes[f.name]);
  const bx=HarbourNorth.boundary.map(p=>p[0]),bz=HarbourNorth.boundary.map(p=>p[1]);
  places.boundary={name:'Shenzhen boundary',overview:true,x:50+(Math.min(...bx)+Math.max(...bx))/174,
    y:50+(Math.min(...bz)+Math.max(...bz))/116,zoom:.35,detailZoom:.35,
    detail:'Follow the dashed boundary from Deep Bay along the Shenzhen River and east to Sha Tau Kok.'};
  groups.at(-1).options.unshift(['boundary','Shenzhen boundary']);
  group('Hiking trails',trails,2.5,3.5,f=>f===trails[0]
    ?'Follow the ochre dashes around Pyramid Hill on the Ma On Shan ridge.'
    :'Follow the violet route across the slopes west of Grassy Hill.');
  group('Summits',peaks.filter(p=>p.name!=='Tai Mo Shan'),2,3,f=>'The triangle marks the mapped summit of '+f.name+'.');
  group('Sports grounds',sites,8,8,f=>{
    if(f===sites[0])return 'Look for the playing field inside Tai Po Sports Ground and the swimming pools immediately to its east.';
    if(f===sites[1])return 'The running track surrounds the playing field beside the Ma On Shan waterfront.';
    return 'The oval track and neighbouring courts mark Lingnan Stadium on the CUHK campus.';
  });

  const areaStyles=Object.keys(groundStyles);
  const areas=sites.flatMap(s=>s.areas).sort((a,b)=>areaStyles.indexOf(a.kind)-areaStyles.indexOf(b.kind));
  const pathD=points=>'M'+points.map(p=>p.join(',')).join('L');
  // Park intersection can leave a pitch as an open line beside the closed rings.
  // Fill styles only draw rings, so that line is skipped instead of being read as one.
  function spaceMark(kind,geometry){
    const style=spaceStyles[kind];
    if(!style||!Array.isArray(geometry)||!geometry.length||!Array.isArray(geometry[0]))return null;
    if(typeof geometry[0][0]==='number'){
      if(!style.width||geometry.length<2)return null;
      return {d:pathD(geometry),ink:style.ink,width:style.width};
    }
    const rings=geometry.filter(ring=>Array.isArray(ring)&&ring.length>=(style.width?2:4)&&typeof ring[0]?.[0]==='number');
    if(!rings.length)return null;
    if(style.width)return {d:rings.map(pathD).join(''),ink:style.ink,width:style.width};
    return {d:rings.map(ring=>pathD(ring)+'Z').join(''),ink:style.ink,width:0};
  }
  function paintSpaces(parent,entries){
    const ns='http://www.w3.org/2000/svg';
    for(const [kind,geometry] of entries){
      const mark=spaceMark(kind,geometry);
      if(!mark)continue;
      const path=document.createElementNS(ns,'path');
      path.setAttribute('data-kind',kind);
      path.setAttribute('d',mark.d);
      path.setAttribute('fill',mark.width?'none':mark.ink);
      path.setAttribute('stroke',mark.width?mark.ink:'none');
      if(kind==='reserve'){
        path.setAttribute('fill-opacity','.13');
        path.setAttribute('fill-rule','evenodd');
        path.setAttribute('stroke','#526e58');
        path.setAttribute('stroke-opacity','.65');
        path.setAttribute('stroke-width','.85');
        path.setAttribute('vector-effect','non-scaling-stroke');
      }
      if(mark.width)path.setAttribute('stroke-width',mark.width);
      parent.appendChild(path);
    }
  }
  const length=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  function markings(area){
    if(!['pitch','swimming_pool'].includes(area.kind))return [];
    const ring=area.rings[0];
    // Only add standard markings to rectangular footprints of the right size.
    let a=ring[0],b=ring[1];
    for(let i=1;i<ring.length;i++)
      if(length(ring[i-1],ring[i])>length(a,b)){a=ring[i-1];b=ring[i]}
    const len=length(a,b);
    if(!len)return [];
    const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len;
    const along=ring.map(([x,z])=>dx*x+dz*z),across=ring.map(([x,z])=>-dz*x+dx*z);
    const u0=Math.min(...along),u1=Math.max(...along),v0=Math.min(...across),v1=Math.max(...across);
    const width=v1-v0,span=u1-u0;
    const twiceArea=ring.slice(1).reduce((s,p,i)=>s+ring[i][0]*p[1]-p[0]*ring[i][1],0);
    if(Math.abs(twiceArea)<1.86*span*width)return [];
    const local=(u,v)=>{
      u+=(u0+u1)/2;v+=(v0+v1)/2;
      return [u*dx-v*dz,u*dz+v*dx];
    };
    if(area.kind==='swimming_pool'){
      if(span<24||span>53||width<11||width>28)return [];
      const count=Math.round(width/2.5);
      return Array.from({length:count-1},(_,i)=>{
        const v=width*((i+1)/count-.5);
        return [local(-span/2+1,v),local(span/2-1,v)];
      });
    }
    if(span<88||span>122||width<51||width>82)return [];
    const end=span/2-1,side=width/2-1;
    const paths=[[local(0,-side),local(0,side)]];
    paths.push(Array.from({length:41},(_,i)=>local(9.15*Math.cos(i*Math.PI/20),9.15*Math.sin(i*Math.PI/20))));
    for(const sign of [-1,1]){
      paths.push([local(sign*end,-20.16),local(sign*(end-16.5),-20.16),
        local(sign*(end-16.5),20.16),local(sign*end,20.16)]);
    }
    return paths;
  }
  const details=areas.map(area=>({...area,lines:markings(area)}));

  const regionalPlaces=[...detailedPlaces,...Object.values(HarbourNorth.regions).flat().filter(p=>!districtNames.has(p.name))];
  const mainLabels=['Hong Kong Island','Kowloon','Lantau Island','Tung Ping Chau','Sai Kung','Tuen Mun',
    'Po Toi','Lamma Island','Cheung Chau','Shenzhen'];
  const labels=[...regionalPlaces,...HarbourNorth.places,...HarbourNorth.labels]
    .sort((a,b)=>(mainLabels.includes(a.name)?mainLabels.indexOf(a.name):100)-(mainLabels.includes(b.name)?mainLabels.indexOf(b.name):100));
  const chartLabels=[];
  const labelWidths=new Map();
  let measure;
  function labelWidth(label){
    const title=label.textContent;
    if(!labelWidths.has(title)){
      if(!measure)measure=document.createElement('canvas').getContext('2d');
      measure.font='600 11px system-ui';
      labelWidths.set(title,Math.ceil(measure.measureText(title).width)+8);
    }
    return labelWidths.get(title);
  }
  function layoutLabels(view,selected){
    // The chart is north-up. Reserve actual label space at this viewport size.
    const {width,height,project}=view,occupied=[];
    for(const {place,node,label,id} of chartLabels){
      const [x,y]=project(...place.point);
      const w=labelWidth(label),flip=x+w>width,left=flip?x-w:x,right=flip?x:x+w;
      const hidden=id===selected || left<0 || right>width || y<18 || y>height ||
        (y<39&&(left<145||right>width-36)) ||
        occupied.some(([l,top,r])=>left<r && right>l && Math.abs(top-y)<17);
      node.style.display=hidden?'none':'';
      if(!hidden){
        label.setAttribute('text-anchor',flip?'end':'start');
        label.setAttribute('x',flip?-5:5);
        occupied.push([left-4,y,right+4]);
      }
    }
  }
  function init(chart,select,landmarks=[]){
    labels.push(...landmarks);
    for(const packet of HarbourStationAreas.packets)surveys.push({...packet,stationArea:true});
    function element(name,attributes,parent=chart){
      const node=document.createElementNS('http://www.w3.org/2000/svg',name);
      for(const [key,value] of Object.entries(attributes))node.setAttribute(key,value);
      parent.appendChild(node);
      return node;
    }
    const originalGroups=select.querySelector('optgroup');
    select.insertBefore(new Option('All Hong Kong','hong-kong'),originalGroups);
    for(const {label,options} of groups){
      const group=document.createElement('optgroup');
      group.label=label;
      for(const [value,text] of options)group.appendChild(new Option(text,value));
      if(label==='Business districts'||label==='Airport'||label==='Northern New Territories'||label==='Shenzhen'||Object.hasOwn(HarbourNorth.regions,label))select.insertBefore(group,originalGroups);
      else select.appendChild(group);
    }
    const north=document.getElementById('northern-map');
    const [left,top,right,bottom]=HarbourNorth.frame;
    const highwayChart=document.getElementById('highway-chart');
    const trafficChart=document.getElementById('regional-traffic');
    const railChart=document.getElementById('rail-traffic'),airChart=document.getElementById('airport-traffic');
    const marineChart=document.getElementById('marine-traffic');
    for(const node of [north,highwayChart,trafficChart,railChart,airChart,marineChart,document.getElementById('northern-art')]){
      Object.assign(node.style,{left:(50+left/87)+'%',top:(50+top/58)+'%',
        width:(right-left)/87+'%',height:(bottom-top)/58+'%'});
    }
    north.setAttribute('viewBox',[left,top,right-left,bottom-top].join(' '));
    highwayChart.setAttribute('viewBox',north.getAttribute('viewBox'));
    trafficChart.setAttribute('viewBox',north.getAttribute('viewBox'));
    railChart.setAttribute('viewBox',north.getAttribute('viewBox'));
    airChart.setAttribute('viewBox',north.getAttribute('viewBox'));
    marineChart.setAttribute('viewBox',north.getAttribute('viewBox'));
    const updateChartSurface=HarbourCoast.chart(element('g',{id:'mapped-coast'},north));
    const airfield=HarbourAirport.data;
    const airportPath=(cls,lines)=>element('path',{class:cls,d:lines.map(pathD).join('')},north);
    for(const kind of ['grass','apron']){
      const surface=element('g',{class:'airport-'+kind,'fill-rule':'evenodd'},north);
      for(const rings of airfield[kind])element('path',{d:rings.map(pathD).join(' ')},surface);
    }
    airportPath('airport-taxiway',airfield.taxiway);
    airportPath('airport-guideline',airfield.taxiway);
    airportPath('airport-stands',airfield.stands);
    const runways=element('g',{class:'airport-runways'},north);
    for(const {ends:line} of HarbourAirport.routes){
      element('path',{d:pathD(line)},runways);
      element('path',{d:pathD(line),class:'runway-centre'},runways);
    }
    HarbourMarineArt.chart(element('g',{id:'marine-shore'},north));
    const blocks=element('g',{class:'northern-blocks'},north);
    for(const [style,d] of HarbourNorth.buildings)element('path',{class:style,d},blocks);
    if(cityParks)parkLayer=element('g',{id:'city-park-details'},blocks);
    districtLayer=element('g',{id:'district-buildings'},blocks);
    if(tungEast)tungEast.chart(element('g',{id:'tung-chung-east-outline'},blocks),element);
    if(cityParks)cityParks.chart(parkLayer,element,element('g',{id:'city-park-roofs'},blocks));
    if(blake)blake.chart(element('g',{id:'blake-pier-roof'},blocks),element);
    if(lake)lake.chart(parkLayer||blocks,element);
    if(typeof HarbourSheungYiu!=='undefined')HarbourSheungYiu.draw(blocks,element);
    if(typeof HarbourTangChungLing!=='undefined')HarbourTangChungLing.draw(blocks,element);
    if(civic)civic.chart(element,element('g',{id:'civic-roofs','pointer-events':'none'},blocks));
    if(stadiums)stadiums.chart(element('g',{id:'stadium-plans','pointer-events':'none'},blocks),element);
    const ranked=element('g',{id:'ranked-survey-roofs','pointer-events':'none'},blocks);
    for(const tower of HarbourRankedTowers.extended){
      const [cx,cz]=tower.centre;
      const lines=tower.chart.map(ring=>'M'+ring.map(([x,z])=>(cx+x)+' '+(cz+z)).join('L')+'Z');
      element('path',{d:lines.slice(0,tower.rings).join(''),fill:'#c8c5ba','fill-rule':'evenodd',
        stroke:'#777f7e','stroke-width':1.4},ranked);
      element('path',{d:lines.slice(tower.rings).join(''),fill:'none',stroke:'#727d7e','stroke-width':1},ranked);
    }
    if(typeof CampusGeometry!=='undefined'){
      // These campuses sit outside the Tolo #campus-ground viewBox, so their colour is painted here.
      const tint=element('g',{id:'campus-tint'},blocks);
      for(const key of ['cityu','hkbu','polyu','lingnan','eduhk']){
        const campus=CampusGeometry[key];
        if(!campus||!campus.buildings.length)continue;
        element('path',{
          class:'footprint-'+key,
          'fill-rule':'evenodd',
          d:campus.buildings.map(ring=>'M'+ring.map(point=>point.join(',')).join('L')+'Z').join('')
        },tint);
      }
    }
    HarbourExhibition.chart(element('g',{id:'expo-waterfront'},north),element,strips);
    airportPath('airport-boarding',airfield.bridges);
    element('path',{class:'airport-bridge-roof',d:pathD(airfield.skyBridgeOutline)+'Z',fill:'#91a9af'},north);
    airportPath('airport-paint',HarbourAirport.markings);
    const boundary=pathD(HarbourNorth.boundary);
    element('path',{d:boundary,class:'boundary-casing'},north);
    element('path',{d:boundary,class:'boundary-ink'},north);
    element('path',{d:pathD(HarbourNorth.maritime),class:'maritime-ink'},north);
    for(const place of labels){
      const {name,point}=place,area=HarbourNorth.labels.includes(place);
      const pin=element('g',{transform:'translate('+point.join(' ')+')','data-north-name':place.id||key(name)},north);
      const symbol=element('g',{class:area?'north-symbol area-name':'north-symbol'},pin);
      if(!area)element('circle',{r:2.6},symbol);
      const label=element('text',{x:5,y:-4},symbol);
      label.textContent=name;
      chartLabels.push({place,node:pin,label,id:place.id||key(name)});
    }
    for(const area of details){
      element('path',{d:area.rings.map(r=>pathD(r)+'Z').join(''),fill:groundStyles[area.kind].fill,
        'fill-rule':'evenodd',stroke:area.kind==='ground'?'none':'#e2e7d0','stroke-width':1.3});
      for(const line of area.lines)element('path',{d:pathD(line),fill:'none',stroke:'#f1edda','stroke-width':1.15});
    }
    if(HarbourOutdoorData.shores){
      const shoreLayer=element('g',{'data-district':'tolo-shores'});
      const {areas,paths}=HarbourOutdoorData.shores;
      paintSpaces(shoreLayer,[...areas,...(typeof CUHKArchitecture==='undefined'?paths:CUHKArchitecture.outdoorPaths(paths))]);
      if(typeof HarbourCuhkLakeside!=='undefined')HarbourCuhkLakeside.chart(element,shoreLayer);
    }
    trails.forEach((trail,i)=>{
      const d=trail.paths.map(pathD).join('');
      element('path',{d,class:'trail-casing'});
      element('path',{d,class:'trail-ink trail-'+i,stroke:trailInk[i]});
    });
    for(const {point,name} of peaks){
      const anchor=element('g',{transform:'translate('+point.join(' ')+')'});
      const symbol=element('g',{class:'summit-symbol'},anchor);
      element('path',{d:'M0 -4.8 L4.8 3.7 H-4.8 Z'},symbol);
      element('text',{x:8,y:3},symbol).textContent=name;
    }
    return updateChartSurface;
  }

  // Even-odd scan conversion splits concave footprints and holes into convex
  // strips. Each strip can then be clipped to the underlying terrain facets.
  function strips(rings,emit){
    const edges=rings.flatMap(r=>r.slice(1).map((p,i)=>[r[i],p])).filter(([a,b])=>a[1]!==b[1]);
    const levels=[...new Set(edges.flatMap(([a,b])=>[a[1],b[1]]))].sort((a,b)=>a-b);
    const at=([a,b],z)=>a[0]+(z-a[1])*(b[0]-a[0])/(b[1]-a[1]);
    for(let i=1;i<levels.length;i++){
      const low=levels[i-1],high=levels[i],mid=(low+high)/2;
      const active=edges.filter(([a,b])=>(a[1]>mid)!==(b[1]>mid)).sort((a,b)=>at(a,mid)-at(b,mid));
      for(let j=1;j<active.length;j+=2){
        const a=active[j-1],b=active[j];
        emit([[at(a,low),low],[at(b,low),low],[at(b,high),high],[at(a,high),high]]);
      }
    }
  }
  function airportGround(vertices,data,height){
    const airfield=HarbourAirport.data;
    for(const [kind,colour,lift,material] of [
      ['grass',[.43,.53,.32],.012,60], ['apron',[.70,.70,.66],.020,59]
    ]){
      for(const rings of airfield[kind])strips(rings,quad=>
        HarbourRoadMesh.appendSurface(vertices,data,height,quad,colour,lift,material));
    }
    function deck(lines,width,lift,rgb){
      for(const line of lines)HarbourRoadMesh.appendDeck(vertices,data,height,line,width,lift,0,rgb);
    }
    deck(airfield.taxiway,21,.032,[.53,.55,.53]);
    deck(airfield.taxiway,1.5,.041,[.91,.72,.35]);
    deck(airfield.stands,1.5,.038,[.83,.61,.28]);
    deck(HarbourHkgTerminals.stopMarks(airfield),.7,.044,[.91,.69,.25]);
    deck(HarbourAirport.markings,3.2,.072,[.92,.91,.80]);
  }
  function terrain(vertices,data,height){
    const ribbon=(p,w,lift,mat)=>HarbourRoadMesh.appendDeck(vertices,data,height,p,w,lift,mat);
    for(const {ends:line} of HarbourAirport.routes)ribbon(line,60,.055,18);
    ribbon(HarbourNorth.boundary,110,.065,10);
    ribbon(HarbourNorth.maritime,210,.065,11);
    for(const area of details){
      const {fill,lift}=groundStyles[area.kind];
      const rgb=[1,3,5].map(i=>parseInt(fill.slice(i,i+2),16)/255);
      strips(area.rings,quad=>HarbourRoadMesh.appendSurface(vertices,data,height,quad,rgb,lift));
      if(area.kind!=='ground')for(const r of area.rings)ribbon(r,1.35,lift+.004,9);
      for(const p of area.lines)ribbon(p,1.1,lift+.006,9);
    }
    trails.forEach((trail,i)=>{for(const p of trail.paths)ribbon(p,12,.037+i*.003,7+i)});
    if(HarbourOutdoorData.shores){
      const shores=HarbourOutdoorData.shores;
      const paths=typeof HarbourCuhkLakeside==='undefined'?shores.paths:
        shores.paths.filter(path=>!HarbourCuhkLakeside.replacesPath(path));
      buildPublicSpaces(vertices,data,height,{areas:shores.areas,
        paths:typeof CUHKArchitecture==='undefined'?paths:CUHKArchitecture.outdoorPaths(paths)});
    }
    for(const {point:[x,z]} of peaks){
      const tri=[[x,z-19],[x+17,z+12],[x-17,z+12],[x,z-19]];
      ribbon(tri,5,.047,9);
    }
  }
  function buildPublicSpaces(vertices,data,height,spaces){
    const rgb=ink=>[1,3,5].map(i=>parseInt(ink.slice(i,i+2),16)/255);
    function stroke(kind,points){
      const style=spaceStyles[kind];
      if(!style?.width||!Array.isArray(points)||points.length<2||typeof points[0]?.[0]!=='number')return;
      HarbourRoadMesh.appendDeck(vertices,data,height,points,style.width,style.lift,0,rgb(style.ink));
    }
    for(const [kind,geometry] of spaces.areas){
      const style=spaceStyles[kind];
      if(!style||!Array.isArray(geometry)||!geometry.length||!Array.isArray(geometry[0]))continue;
      if(typeof geometry[0][0]==='number'){stroke(kind,geometry);continue}
      if(style.width){for(const ring of geometry)stroke(kind,ring);continue}
      const rings=geometry.filter(ring=>Array.isArray(ring)&&ring.length>=4&&typeof ring[0]?.[0]==='number');
      if(!rings.length)continue;
      // The reserve is a mapped boundary. Its interior uses the normal terrain material.
      if(kind==='reserve'){
        for(const ring of rings){
          const outline=ring.filter(([x,z],i)=>!i||x!==ring[i-1][0]||z!==ring[i-1][1]);
          if(outline.length>=3)HarbourRoadMesh.appendDeck(vertices,data,height,outline,2,style.lift,0,rgb('#657f69'));
        }
        continue;
      }
      const color=rgb(style.ink);
      const material=kind==='water'?55:['park','wetland','grounds','beach','mud'].includes(kind)?54:0;
      strips(rings,quad=>HarbourRoadMesh.appendSurface(vertices,data,height,quad,color,style.lift,material));
    }
    for(const [kind,points] of spaces.paths)stroke(kind,points);
  }
  function drawBuildings(svg){
    if(svg.childElementCount)return;
    const ns='http://www.w3.org/2000/svg';
    const defs=document.createElementNS(ns,'defs');
    svg.appendChild(defs);
    for(const [i,tiles] of HarbourOutdoorData.streets.entries()){
      const layer=document.createElementNS(ns,'g');
      layer.setAttribute('id','chart-streets-'+i);
      for(const d of tiles){
        const path=document.createElementNS(ns,'path');path.setAttribute('d',d);layer.appendChild(path);
      }
      defs.appendChild(layer);
      for(const style of ['street-edge',i?'main-street':'local-street']){
        const ink=document.createElementNS(ns,'use');
        ink.setAttribute('href','#chart-streets-'+i);
        ink.setAttribute('class',style);svg.appendChild(ink);
      }
    }
    const stationChart=typeof HarbourOldTaiPoRailwayStation!=='undefined'
      ?HarbourOldTaiPoRailwayStation.replaceChart(HarbourOutdoorData.buildings):null;
    for(const [style,d] of stationChart?.paths??HarbourOutdoorData.buildings){
      const path=document.createElementNS(ns,'path');
      path.setAttribute('class',style);
      let rest=typeof HarbourGreenHub==='undefined'?d:HarbourGreenHub.withoutLegacyChart(style,d);
      if(style==='shatin-tower')for(const b of rentalBlocks){
        if(b.district!=='taiPo'||!rest.includes(b.outline))continue;
        rest=rest.replace(b.outline,'');
        const block=document.createElementNS(ns,'path');
        for(const [key,value] of Object.entries({'data-rental':b.id,d:'M'+b.ring.join('L')+'Z',
            fill:'#9bc5bc',stroke:'#295d5b','stroke-width':1.2}))block.setAttribute(key,value);
        const title=document.createElementNS(ns,'title');
        title.textContent=b.name;block.appendChild(title);svg.appendChild(block);
      }
      path.setAttribute('d',rest);svg.appendChild(path);
    }
    if(stationChart?.matched)HarbourOldTaiPoRailwayStation.drawChart(svg,document);
  }
  return {rentalShell,init,places,labels,layoutLabels,terrain,strips,airportGround,buildPublicSpaces,drawBuildings,loadDistrictsNear,drawDistrictChart,
    surveys,loadSkylineAhead,extensionFrame,decodeGround,get extensionGrid(){return extensionGrid},pathLift:spaceStyles.path.lift,
    get districtUnavailable(){return surveys.some(s=>s.near&&s.retryAfter>0&&!s.loading)},
    retryDistricts(){for(const survey of surveys)if(survey.near)survey.retryAfter=0}};
})();
