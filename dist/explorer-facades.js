// Selected Wikimedia Commons photographs. Each record carries its original file
// page, author, photo or upload year and licence. Coordinates are site anchors in metres.
const ExplorerFacades=(()=>{
  if(new URLSearchParams(location.search).get('classic')==='1')return;
  const embedded={};
  const sites=[["jardine-house","Jardine House",4,-4671,16854,"2008","WiNG","CC BY 3.0","https://creativecommons.org/licenses/by/3.0","https://commons.wikimedia.org/wiki/File:HK_Jardine_House.jpg"],
    ["cheung-kong-center","Cheung Kong Center",4,-4528,17237,"2008","Baycrest","CC BY-SA 2.5","https://creativecommons.org/licenses/by-sa/2.5","https://commons.wikimedia.org/wiki/File:Cheung_Kong_Center.jpg"],
    ["chater-house","Chater House",4,-4745,16940,"2008","Baycrest","CC BY-SA 2.5","https://creativecommons.org/licenses/by-sa/2.5","https://commons.wikimedia.org/wiki/File:Chater_House_2008.jpg"],
    ["world-wide-house","World-Wide House",4,-4806,16908,"2008","WiNG","CC BY-SA 3.0","https://creativecommons.org/licenses/by-sa/3.0","https://commons.wikimedia.org/wiki/File:HK_World_Wide_House.jpg"],
    ["wing-on-house","Wing On House",4,-4930,16744,"2007","Chong Fat","Public domain","","https://commons.wikimedia.org/wiki/File:HK_WingOnHouse.jpg"],
    ["bank-of-china-tower","Bank of China Tower",4,-4420,17271,"2008","WiNG","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:HK_Bank_of_China_Tower_2008_(2).jpg"],
    ["hsbc-building","HSBC Building",4,-4634,17153,"2008","WiNG","CC BY 3.0","https://creativecommons.org/licenses/by/3.0","https://commons.wikimedia.org/wiki/File:HK_HSBC_Main_Building_2008.jpg"],
    ["standard-chartered-bank-building","Standard Chartered Bank Building",4,-4685,17139,"2008","Baycrest","CC BY-SA 2.5","https://creativecommons.org/licenses/by-sa/2.5","https://commons.wikimedia.org/wiki/File:Standard_Chartered_Bank_Building.jpg"],
    ["exchange-square","Exchange Square",4,-4752,16805,"2008","WiNG","CC BY 3.0","https://creativecommons.org/licenses/by/3.0","https://commons.wikimedia.org/wiki/File:HK_Exchange_Square.jpg"],
    ["entertainment-building","Entertainment Building",4,-4952,17024,"2007","WiNG","CC BY 3.0","https://creativecommons.org/licenses/by/3.0","https://commons.wikimedia.org/wiki/File:HK_Entertainment_Building.jpg"],
    ["central-building","Central Building",4,-4862,17040,"2007","Chong Fat","Public domain","","https://commons.wikimedia.org/wiki/File:HK_CentralBuilding.jpg"],
    ["alexandra-house","Alexandra House",4,-4734,17021,"2007","Pp2007","Public domain","","https://commons.wikimedia.org/wiki/File:Alexandra_House.JPG"],
    ["man-yee-building","Man Yee Building",4,-4981,16785,"2013","Bazimie101","CC BY-SA 3.0","https://creativecommons.org/licenses/by-sa/3.0","https://commons.wikimedia.org/wiki/File:HK_Bus_101_Tour_view_Des_Voeux_Road_Central_Man_Yee_Plaza_facade_April_2013.JPG"],
    ["hang-seng-bank-headquarters-building","Hang Seng Bank Headquarters Building",4,-4972,16676,"2015","Wishds","CC BY-SA 3.0","https://creativecommons.org/licenses/by-sa/3.0","https://commons.wikimedia.org/wiki/File:Sheung_Wan_Skyscrapers.jpg"],
    ["the-center","The Center",4,-5127,16676,"2018","Baycrest","CC BY-SA 2.5","https://creativecommons.org/licenses/by-sa/2.5","https://commons.wikimedia.org/wiki/File:The_Center_2018.jpg"],
    ["citic-tower","CITIC Tower",4,-3843,17114,"2008","WiNG","CC BY 3.0","https://creativecommons.org/licenses/by/3.0","https://commons.wikimedia.org/wiki/File:HK_Citic_Tower.jpg"],
    ["far-east-finance-centre","Far East Finance Centre",4,-4173,17182,"2009","WiNG","CC BY 3.0","https://creativecommons.org/licenses/by/3.0","https://commons.wikimedia.org/wiki/File:Far_East_Finance_Centre_2009.jpg"],
    ["hopewell-centre","Hopewell Centre",4,-3389,17777,"2012","tsechanwah","CC BY 3.0","https://creativecommons.org/licenses/by/3.0","https://commons.wikimedia.org/wiki/File:Hopewell_Building_as_seen_from_Bowen_Road_-_panoramio_(Cropped).jpg"],
    ["harcourt-house","Harcourt House",4,-3557,17296,"2007","Chong Fat","Public domain","","https://commons.wikimedia.org/wiki/File:HK_HarcourtHouse.jpg"],
    ["china-resources-building","China Resources Building",4,-2989,17185,"2014","Wing1990hk","CC BY 3.0","https://creativecommons.org/licenses/by/3.0","https://commons.wikimedia.org/wiki/File:China_Resources_Building_201408.jpg"],
    ["lippo-centre","Lippo Centre",4,-4223,17259,"2011","Craddocktm","CC BY-SA 3.0","https://creativecommons.org/licenses/by-sa/3.0","https://commons.wikimedia.org/wiki/File:Lippo_centre.jpg"],
    ["central-plaza","Central Plaza",4,-3192,17181,"2009","Wing1990hk","CC BY 3.0","https://creativecommons.org/licenses/by/3.0","https://commons.wikimedia.org/wiki/File:Hong_Kong_Convention_and_Exhibition_Centre_200906(cropped).jpg"],
    ["the-murray","The Murray",4,-4573,17398,"2007","Baycrest","CC BY-SA 2.5","https://creativecommons.org/licenses/by-sa/2.5","https://commons.wikimedia.org/wiki/File:Murray_Building.jpg"],
    ["bank-of-america-tower","Bank of America Tower",4,-4272,17118,"2015","Wing1990hk","CC BY 3.0","https://creativecommons.org/licenses/by/3.0","https://commons.wikimedia.org/wiki/File:Bank_of_America_Tower_2015.jpg"],
    ["hong-kong-arts-centre","Hong Kong Arts Centre",4,-3467,17163,"2017","Flau2018","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:Hong_Kong_Arts_Centre.jpg"],
    ["hong-kong-club-building","Hong Kong Club Building",4,-4479,17020,"2007","WiNG","CC BY-SA 3.0","https://creativecommons.org/licenses/by-sa/3.0","https://commons.wikimedia.org/wiki/File:Hong_Kong_Club_Building.jpg"],
    ["immigration-tower","Immigration Tower",4,-3245,17210,"2007","Chong Fat","Public domain","","https://commons.wikimedia.org/wiki/File:HK_ImmgrationTower.JPG"],
    ["revenue-tower","Revenue Tower",4,-3365,17212,"2016","Exploringlife","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:Revenue_Tower_(higher_resolution).JPG"],
    ["western-market","Western Market",15,-5582,16397,"2010","WiNG","CC BY-SA 3.0","https://creativecommons.org/licenses/by-sa/3.0","https://commons.wikimedia.org/wiki/File:Western_Market_Overview_201008.jpg","上環 上环 西港城 德輔道中 Des Voeux Road Central"],
    ["woo-cheong","Woo Cheong Pawn Shop",11,-3406,17596,"2024","HUIE 505 BARWOO","CC0","https://creativecommons.org/publicdomain/zero/1.0/","https://commons.wikimedia.org/wiki/File:HK_WC_%E7%81%A3%E4%BB%94_Wan_Chai_%E8%8E%8A%E5%A3%AB%E6%95%A6%E9%81%93_62_Johnston_Road_Woo_Cheong_Pawn_Shop_May_2024_R12S.jpg","灣仔 湾仔 Wanchai 和昌大押 莊士敦道 The Pawn Johnston Road"],
    ["sunbeam-theatre","Sunbeam Theatre (former)",16,-466,15937,"2008","Chong Fat","CC BY-SA 3.0","https://creativecommons.org/licenses/by-sa/3.0","https://commons.wikimedia.org/wiki/File:HK_SunBeamTheatre_2008.JPG","北角 新光戲院 新光劇院 英皇道 僑輝大廈 Kiu Fai Mansion"],
    ["coronet-court","Coronet Court · Hoi Tin Tong",16,-822,16016,"2026","Sev3n TEAODN MM200 MN","CC0","https://creativecommons.org/publicdomain/zero/1.0/","https://commons.wikimedia.org/wiki/File:HK_NP_%E5%8C%97%E8%A7%92%E9%81%93_North_Point_Road_n_%E8%8B%B1%E7%9A%87%E9%81%93_King%27s_Road_Coronet_Court_shops_morning_September_2026_N13P_02.jpg","北角 海天堂 皇冠大廈 豐盛靚餸 英皇道 Circle K"],
    ["southorn-centre","Southorn Centre · Hennessy Road",11,-3267,17482,"2026","LN9267","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:Southorn_Centre_entry_20-08-2026.jpg","灣仔 湾仔 Wanchai 修頓中心 軒尼詩道 130"],
    ["shing-fat","Shing Fat Coconut & New King Yuen",11,-3250,17649,"2012","MC6SWC","CC BY-SA 3.0","https://creativecommons.org/licenses/by-sa/3.0","https://commons.wikimedia.org/wiki/File:HK_Wan_Chai_Spring_Garden_Lane_Shing_Fat_Coconut_Co_shop_Nov-2012.JPG","灣仔 湾仔 Wanchai 成發椰子 新景園 春園街 Spring Garden Lane"],
    ["sunbeam-marquee","Sunbeam Theatre · Side marquee (former)",16,-445,15929,"2014","Exploringlife","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:Sunbeam_Theatre.JPG","北角 新光戲院 新光劇院 僑輝大廈"],
    ["coronet-entrance","Coronet Court · North Point Road",16,-815,16007,"2026","Sev3n TEAODN MM200 MN","CC0","https://creativecommons.org/publicdomain/zero/1.0/","https://commons.wikimedia.org/wiki/File:HK_NP_%E5%8C%97%E8%A7%92%E9%81%93_North_Point_Road_n_%E8%8B%B1%E7%9A%87%E9%81%93_King%27s_Road_Coronet_Court_n_shops_morning_September_2026_N13P_06.jpg","北角 皇冠大廈 得寶臻選 北角道"],
    ["coronet-shops","Coronet Court · Fresh food shops",16,-817,15997,"2026","Sev3n TEAODN MM200 MN","CC0","https://creativecommons.org/publicdomain/zero/1.0/","https://commons.wikimedia.org/wiki/File:HK_NP_%E5%8C%97%E8%A7%92%E9%81%93_North_Point_Road_n_%E8%8B%B1%E7%9A%87%E9%81%93_King%27s_Road_Coronet_Court_shops_morning_September_2026_N13P_04.jpg","北角 得寶臻選 豐盛靚餸 北角道"],
    ["chung-kee","Chung Kee Congee · Millan House",16,-791,15985,"2026","Sev3n TEAODN MM200 MN","CC0","https://creativecommons.org/publicdomain/zero/1.0/","https://commons.wikimedia.org/wiki/File:HK_NP_%E5%8C%97%E8%A7%92%E9%81%93_North_Point_Road_n_%E8%8B%B1%E7%9A%87%E9%81%93_King%27s_Road_%E5%BF%A0%E8%A8%98%E7%B2%A5%E5%93%81_Chung_Kee_Congee_morning_September_2026_N13P_01.jpg","北角 忠記粥品 文瀾樓 北角道 Mil Lan House"],
    ["java-road-market","Java Road Market · Municipal Services Building",16,-487,15818,"2025","LN9267","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:Java_Road_Municipal_Services_Building_22-12-2025.jpg","北角 渣華道市政大廈 渣華道街市"],
    ["jackpot-restaurant","Jackpot Restaurant · Nim Chi Lau",15,-5342,16518,"2024","Hung Wing Sam Norman","CC0","https://creativecommons.org/publicdomain/zero/1.0/","https://commons.wikimedia.org/wiki/File:HK_SW_Sheung_Wan_Wing_Lok_Street_shop_%E5%A4%9A%E5%AF%B6%E6%A8%82%E8%8C%B6%E9%A4%90%E5%BB%B3_Jackpot_Restaurant_March_2024_R12S_01.jpg","上環 上环 多寶樂茶餐廳 念慈樓 永樂街 Wing Lok Street"],
    ["shing-lung-hong","Shing Lung Hong · Yau Sing Building",15,-5628,16444,"2025","Wandenging Biimou","CC0","https://creativecommons.org/publicdomain/zero/1.0/","https://commons.wikimedia.org/wiki/File:HK_SW_%E4%B8%8A%E7%92%B0_Sheung_Wan_Wing_Lok_Street_shop_Shing_Lung_Hong_Crabs_August_2025_N13P_01.jpg","上環 上环 盛隆行 大閘蟹 永樂街 有成大廈 Wing Lok Street"],
    ["fung-lok","Fung Lok Commercial Building · Chong Hing Bank",15,-5669,16453,"2025","Wandenging Biimou","CC0","https://creativecommons.org/publicdomain/zero/1.0/","https://commons.wikimedia.org/wiki/File:HK_SW_%E4%B8%8A%E7%92%B0_Sheung_Wan_%E6%96%87%E5%92%B8%E8%A1%97_Bonham_Strand_Fung_Lok_Commercial_Buildng_shop_Chong_Hing_Bank_August_2025_N13P_03.jpg","上環 上环 豐樂商業大廈 創興銀行 永樂街 文咸街 Bonham Strand"],
    ["joint-publishing","Joint Publishing · Hong Chiang Building",11,-3159,17544,"2014","Yushwiamoa","CC BY-SA 3.0","https://creativecommons.org/licenses/by-sa/3.0","https://commons.wikimedia.org/wiki/File:HK_Wan_Chai_night_141-147_Johnston_Road_Joint_Publishing_bookstore_May-2014.JPG","灣仔 湾仔 Wanchai 三聯書店 鴻江大廈 莊士敦道 Johnston Road"],
    ["flk-tower","Fung Leung Kee Tower · China CITIC Bank",11,-3120,17541,"2026","MADSHFA 338 ONAM","CC0","https://creativecommons.org/publicdomain/zero/1.0/","https://commons.wikimedia.org/wiki/File:HK_WCD_%E7%81%A3%E4%BB%94_Wan_Chai_%E8%8E%8A%E5%A3%AB%E9%A0%93%E9%81%93_157_Johnston_Road_%E9%A6%AE%E8%89%AF%E8%A8%98%E5%A4%A7%E5%BB%88_Fung_Leung_Kee_Tower_shop_%E4%B8%AD%E4%BF%A1%E9%8A%80%E8%A1%8C_China_Citic_Bank_November_2026_N13P.jpg","灣仔 湾仔 Wanchai 馮良記大廈 中信銀行 莊士敦道 FLK Tower Johnston Road"],
    ["new-bowling","New Bowling Watch & Jewellery",11,-3115,17541,"2026","MADSHFA 338 ONAM","CC0","https://creativecommons.org/publicdomain/zero/1.0/","https://commons.wikimedia.org/wiki/File:HK_WCD_%E7%81%A3%E4%BB%94_Wan_Chai_%E8%8E%8A%E5%A3%AB%E9%A0%93%E9%81%93_157_Johnston_Road_%E9%A6%AE%E8%89%AF%E8%A8%98%E5%A4%A7%E5%BB%88_Fung_Leung_Kee_Tower_shop_%E6%96%B0%E5%AF%B6%E5%AF%A7%E9%90%98%E9%8C%B6_%E7%8F%A0%E5%AF%B6_New_Bowling_Watch_%26_Jewellery_November_2026_N13P_01.jpg","灣仔 湾仔 Wanchai 新寶寧鐘錶珠寶 馮良記大廈 莊士敦道 Johnston Road"],
    ["sun-kwong","Sun Kwong Accounting Books · Hennessy Road (archive)",11,-3712,17448,"2007","CooLemon","CC BY-SA 3.0","https://creativecommons.org/licenses/by-sa/3.0/","https://commons.wikimedia.org/wiki/File:HK_Wan_Chai_Hennessy_Road_10_Sun_Kwong_Accounting_Book_Shop.JPG","灣仔 湾仔 Wanchai 新光帳簿 新光賬簿 軒尼詩道"],
    ["cityplaza","Cityplaza · King’s Road",17,1326,16570,"2008","LN5806","CC BY-SA 3.0","https://creativecommons.org/licenses/by-sa/3.0/","https://commons.wikimedia.org/wiki/File:Cityplaza_entrance.jpg","太古 太古城 Taikoo 太古城中心 英皇道 Kings Road"],
    ["cityplaza-one","Cityplaza One",17,1375,16560,"2009","Wing1990hk","CC BY 3.0","https://creativecommons.org/licenses/by/3.0","https://commons.wikimedia.org/wiki/File:Cityplaza_One_2009.jpg","太古 太古城 Taikoo 太古城中心一座 英皇道 Kings Road"],
    ["kornhill-south","Kornhill Plaza South · AEON Style",17,1167,16697,"2017","Ceeseven","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:Kornhill_Plaza_South_Wing_Main_Entrance.jpg","太古 太古城 Taikoo 康怡廣場南座 永旺 康山道 Kornhill Road"],
    ["dragon-ball-bakery","New Dragon Ball Bakery",18,2640,17278,"2021","Linguaing Yauwimop","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:HK_SKW_%E7%AD%B2%E7%AE%95%E7%81%A3_Shau_Kei_Wan_%E7%AD%B2%E7%AE%95%E7%81%A3%E6%9D%B1%E5%A4%A7%E8%A1%97_105_Main_Street_East_%E6%9D%B1%E6%88%90%E6%A8%93_Tung_Shing_House_%E6%96%B0%E9%BE%8D%E7%8F%A0%E9%A4%85%E5%BA%97_New_Dragan_Ball_Bakery_October_2021_SS2_01.jpg","筲箕灣 筲箕湾 SKW 新龍珠餅店 東成樓 筲箕灣東大街 Main Street East 105"],
    ["lime-gala","Lime Gala · Kam Kee Cafe",18,2494,17479,"2026","Ricky36","CC0","https://creativecommons.org/publicdomain/zero/1.0/","https://commons.wikimedia.org/wiki/File:Lime_Gala_Shopping_Centre_at_Shau_Kei_Wan_Road.jpg","筲箕灣 筲箕湾 SKW 形薈 金記冰室 筲箕灣道 Shau Kei Wan Road"],
    ["lime-gala-entrance","Lime Gala · Aldrich Street",18,2524,17483,"2026","Ricky36","CC0","https://creativecommons.org/publicdomain/zero/1.0/","https://commons.wikimedia.org/wiki/File:Lime_Gala_Shopping_Centre_entrance.jpg","筲箕灣 筲箕湾 SKW 形薈 愛秩序街 商場"],
    ["ka-fook","Ka Fook Building",18,2270,17332,"2026","Ricky36","CC0","https://creativecommons.org/publicdomain/zero/1.0/","https://commons.wikimedia.org/wiki/File:Ka_Fook_Building_Entrance.jpg","筲箕灣 筲箕湾 SKW 嘉福大廈 筲箕灣道 Shau Kei Wan Road"],
    ["bea-skw","Bank of East Asia · Shau Kei Wan",18,2268,17328,"2026","Ricky36","CC0","https://creativecommons.org/publicdomain/zero/1.0/","https://commons.wikimedia.org/wiki/File:Bank_of_East_Asia_Shau_Kei_Wan_Branch.jpg","筲箕灣 筲箕湾 SKW 東亞銀行 筲箕灣道 嘉福大廈 BEA"],
    ["east-pavilion","East Pavilion · PARKnSHOP",9,770,16681,"2024","Gosu MSAIO WIEEH 02","CC0","https://creativecommons.org/publicdomain/zero/1.0/","https://commons.wikimedia.org/wiki/File:HK_QB_%E9%B0%82%E9%AD%9A%E6%B6%8C_Quarry_Bay_%E9%B0%82%E9%AD%9A%E6%B6%8C%E8%A1%97_Quarry_Bay_Street_%E6%9D%B1%E5%8C%AF%E5%9D%8A_East_Pavilion_n_ParknShop_Supermarket_November_2024_R12S.jpg","鰂魚涌 鲗鱼涌 東匯坊 百佳超級市場 鰂魚涌街 Quarry Bay Street"],
    ["tai-ping-market","Tai Ping Market · East Pavilion",9,770,16687,"2024","Gosu MSAIO WIEEH 02","CC0","https://creativecommons.org/publicdomain/zero/1.0/","https://commons.wikimedia.org/wiki/File:HK_QB_%E9%B0%82%E9%AD%9A%E6%B6%8C_Quarry_Bay_%E9%B0%82%E9%AD%9A%E6%B6%8C%E8%A1%97_Quarry_Bay_Street_%E6%9D%B1%E5%8C%AF%E5%9D%8A_East_Pavilion_mall_%E5%A4%AA%E5%B9%B3%E8%A1%97%E5%B8%82_Tai_Ping_Food_Market_November_2024_R12S.jpg","鰂魚涌 鲗鱼涌 太平街市 東匯坊 鰂魚涌街 Quarry Bay Street"],
    ["shing-kee-wonton","Shing Kee Wonton Noodles",18,2641,17411,"2021","Linguaing Yauwimop","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:HK_SKW_%E7%AD%B2%E7%AE%95%E7%81%A3_Shau_Kei_Wan_%E9%87%91%E8%8F%AF%E8%A1%97_Kam_Wa_Street_%E7%AD%B2%E7%AE%95%E7%81%A3%E6%9D%B1%E5%A4%A7%E8%A1%97_Main_Street_East_restaurant_noodle_shop_October_2021_SS2.jpg","筲箕灣 筲箕湾 SKW 成記雲吞麵 金華街 Kam Wa Street 5"],
    ["galaxy-plaza","Galaxy Plaza · Mong Lung Street",18,2587,17469,"2021","姒姓賢寧","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:The_address_of_Galaxy_Plaza,_Shau_Kei_Wan_in_May_2021.jpg","筲箕灣 筲箕湾 SKW 銀河廣場 望隆街"],
    ["oxford-house","Oxford House · Taikoo Place",9,926,16394,"2021","Wpcpey","CC BY 4.0","https://creativecommons.org/licenses/by/4.0","https://commons.wikimedia.org/wiki/File:Oxford_House_2021.jpg","鰂魚涌 鲗鱼涌 濠豐大廈 太古坊 英皇道"],
    ["two-taikoo-place","Two Taikoo Place",9,824,16450,"2023","Pp0912","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:Two_Taikoo_Place.jpg","鰂魚涌 鲗鱼涌 太古坊二座 英皇道"],
    ["quarry-bay-market","Quarry Bay Municipal Services Building",9,753,16770,"2012","Dltl2010","CC BY-SA 3.0","https://creativecommons.org/licenses/by-sa/3.0","https://commons.wikimedia.org/wiki/File:Quarry_Bay_Municipal_Services_Building.JPG","鰂魚涌 鲗鱼涌 鰂魚涌市政大廈 鰂魚涌街市 Quarry Bay Market"],
    ["kornhill-north","Kornhill Plaza North",17,1260,16654,"2015","Wing1990hk","CC BY 3.0","https://creativecommons.org/licenses/by/3.0","https://commons.wikimedia.org/wiki/File:Kornhill_Plaza_201506.jpg","太古 太古城 Taikoo 康怡廣場北座 康山道 Kornhill Road"],
    ["westlands-shops","Westlands Gardens · Street shops",9,846,16601,"2024","Chausm SL Psamdimu","CC0","https://creativecommons.org/publicdomain/zero/1.0/","https://commons.wikimedia.org/wiki/File:HK_QB_%E9%B0%82%E9%AD%9A%E6%B6%8C_Quarry_Bay_%E8%8F%AF%E8%98%AD%E8%B7%AF_Westlands_Road_October_2024_R12S_01.jpg","鰂魚涌 鲗鱼涌 華蘭花園 華蘭路 譚仔雲南米線 吉野家 7-Eleven Yoshinoya TamJai"],
    ["qdama","Qdama · Westlands Road",9,848,16629,"2024","Gosu MSAIO WIEEH 02","CC0","https://creativecommons.org/publicdomain/zero/1.0/","https://commons.wikimedia.org/wiki/File:HK_QB_%E9%B0%82%E9%AD%9A%E6%B6%8C_Quarry_Bay_%E8%8B%B1%E7%9A%87%E9%81%93_King%27s_Road_Westlands_Road_shop_QDAMA_Food_November_2024_R12S.612.jpg","鰂魚涌 鲗鱼涌 錢大媽 钱大妈 華蘭花園 華蘭路"],
    ["kornhill-dining","Kornhill Plaza · 玉桃軒",17,1293,16698,"2020","Sanh Yemileoop","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:HK_QB_%E9%B0%82%E9%AD%9A%E6%B6%8C_Quarry_Bay_King%27s_Road_Kornhill_Plaza_shop_Pizza_Express_restaurant_Aeon_store_April_2020_SSG.jpg","太古 太古城 Taikoo 康怡廣場 玉桃軒 PizzaExpress"],
    ["tai-on","Tai On Building",19,1788,16897,"2024","W Vkam POWAN BAy","CC0","https://creativecommons.org/publicdomain/zero/1.0/","https://commons.wikimedia.org/wiki/File:HK_SWH_Shau_Kei_Wan_Road_rain_yellow_line_marking_on_floor_Tai_On_Building_facade_June_2024_R12S_01.jpg","西灣河 西湾河 SWH 太安樓 太安楼 Shau Kei Wan Road"],
    ["tai-on-bank","Tai On · Dah Sing Bank",19,1778,16886,"2019","Yamsao UiOEfhed","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:HK_%E8%A5%BF%E7%81%A3%E6%B2%B3_Sai_Wan_Ho_%E7%AD%B2%E7%AE%95%E7%81%A3%E9%81%93_Shau_Kei_Wan_Road_%E5%A4%AA%E5%AE%89%E6%A8%93_Tai_On_Building_Dah_Sing_Bank_September_2019_SSG_01.jpg","西灣河 西湾河 SWH 太安樓 大新銀行 大新银行"],
    ["swh-market","Sai Wan Ho Market",19,1857,16935,"2021","YASUIOH TSUI","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:HK_SWH_%E8%A5%BF%E7%81%A3%E6%B2%B3_Sai_Wan_Ho_%E5%A4%AA%E5%AE%89%E8%A1%97_Tai_On_Street_Sai_Wan_Ho_Municipal_Services_Building_August_2021_SS2_10.jpg","西灣河 西湾河 SWH 西灣河街市及熟食中心 西灣河體育館 Sports Centre Tai On Street"],
    ["swh-civic","Sai Wan Ho Civic Centre",19,1840,16985,"2022","SOAOKAITSAM BROAD WAY 085","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:HK_SKW_%E7%AD%B2%E7%AE%95%E7%81%A3%E9%81%93_Shau_Kei_Wan_Road_%E8%A5%BF%E7%81%A3%E6%B2%B3%E5%B8%82%E6%94%BF%E5%A4%A7%E5%BB%88_Sai_Wan_Ho_Municipal_Services_Building_May_2022_Px3.jpg","西灣河 西湾河 SWH 西灣河文娛中心"],
    ["new-jade","New Jade Shopping Arcade",20,3352,19004,"2024","Layee LE mANDEIOU","CC0","https://creativecommons.org/publicdomain/zero/1.0/","https://commons.wikimedia.org/wiki/File:HK_Chai_Wan_%E6%96%B0%E7%BF%A0%E5%95%86%E5%A0%B4_New_Jade_Gardens_Shopping_Arcade_mall_name_sign_September_2024_R12S_01.jpg","柴灣 柴湾 Chaiwan 新翠商場 新翠商城 新翠花園"],
    ["youth-square","Youth Square",20,3323,19048,"2010","WiNG","CC BY-SA 3.0","https://creativecommons.org/licenses/by-sa/3.0","https://commons.wikimedia.org/wiki/File:HK_Youth_Square.jpg","柴灣 柴湾 Chaiwan 青年廣場 青年广场 Wan Tsui Road"],
    ["chai-wan-market","Chai Wan Municipal Services Building",20,3645,19022,"2012","Etaishun","CC BY-SA 3.0","https://creativecommons.org/licenses/by-sa/3.0","https://commons.wikimedia.org/wiki/File:HK_Chai_Wan_Road_Municipal_Services_Building_facade_Sept-2012.JPG","柴灣 柴湾 Chaiwan 柴灣市政大廈 柴灣街市 Chai Wan Market"],
    ["greenwood-laundry","Greenwood Terrace · Laundry",20,3153,18665,"2018","YWFLum1un I0701","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:HK_%E6%9F%B4%E7%81%A3_Chai_Wan_%E5%BA%B7%E6%B0%91%E8%A1%97_118_Hong_Man_Street_%E5%BA%B7%E7%BF%A0%E5%8F%B0%E5%95%86%E6%A5%AD%E4%B8%AD%E5%BF%83_Greenwood_Terrace_shopping_mall_July_2018_IX2.jpg","柴灣 柴湾 Chaiwan 康翠臺 康翠乾濕洗專門店 Tai Man Street"],
    ["qdama-chai-wan","Qdama · Chai Wan Road",20,3652,18961,"2023","Huensgic SH 20017","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:HK_%E6%9F%B4%E7%81%A3%E9%81%93_Chai_Wan_Road_shop_QDAMA_Food_July_2023_Px3.jpg","柴灣 柴湾 Chaiwan 錢大媽 钱大妈 柴灣道"],
    ["winner-centre","Winner Centre",20,3524,19006,"2023","Huensgic SH 20017","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:HK_%E6%9F%B4%E7%81%A3%E9%81%93_Chai_Wan_Road_Winner_Centre_July_2023_Px3.jpg","柴灣 柴湾 Chaiwan 永利中心 柴灣道 Chai Wan Road"],
    ["hong-man","Hong Man Industrial Centre",20,3105,18856,"2019","Underwaterbuffalo","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:Hong_Man_Industrial_Centre_01.jpg","柴灣 柴湾 Chaiwan 康民工業中心 康民街"],
    ["sunrise-industrial","Sunrise Industrial Building",20,3169,18711,"2025","WickerterEXPERTZ MMYPOOA","CC0","https://creativecommons.org/publicdomain/zero/1.0/","https://commons.wikimedia.org/wiki/File:HK_%E6%9F%B4%E7%81%A3_Chai_Wan_%E5%BA%B7%E6%B0%91%E8%A1%97_Hong_Man_Street_brown_facade_%E6%96%B0%E5%8A%9B%E5%B7%A5%E6%A5%AD%E5%A4%A7%E5%BB%88_Sunrise_Industrial_Building_October_2025_N13P_02.jpg","柴灣 柴湾 Chaiwan 新力工業大廈 康民街 Hong Man Street"],
    ["hong-man-garage","Hong Man Street · Garage",20,3158,18719,"2025","WickerterEXPERTZ MMYPOOA","CC0","https://creativecommons.org/publicdomain/zero/1.0/","https://commons.wikimedia.org/wiki/File:HK_%E6%9F%B4%E7%81%A3_Chai_Wan_%E5%BA%B7%E6%B0%91%E8%A1%97_Hong_Man_Street_building_blue_facade_n_car_beauty_shop_October_2025_N13P.jpg","柴灣 柴湾 Chaiwan 加利車行 康民街"],
    ["island-resort-mall","Island Resort Mall",21,4741,18736,"2010","Macwantsui","CC BY-SA 3.0","https://creativecommons.org/licenses/by-sa/3.0","https://commons.wikimedia.org/wiki/File:HK_Chai_Wan_Siu_Sai_Wan_Road_footbridge_evening_view_%E8%97%8D%E7%81%A3%E5%BB%A3%E5%A0%B4_Island_Resort.jpg","小西灣 小西湾 SSW 藍灣廣場 蓝湾广场 藍灣半島"],
    ["island-resort-entry","Island Resort Mall · Entrance",21,4741,18736,"2007","BLUEAST (assumed)","Public domain","","https://commons.wikimedia.org/wiki/File:HK_Siu_Sai_Wan_Island_Resort_Mall_fd.JPG","小西灣 小西湾 SSW 藍灣廣場 入口"],
    ["siu-sai-wan-plaza","Siu Sai Wan Plaza · Dusk",21,4572,19079,"2015","Mk2010","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:Siu_Sai_Wan_Plaza_at_dusk_(Hong_Kong).jpg","小西灣 小西湾 SSW 小西灣廣場 Circle K"],
    ["ssw-plaza-slats","Siu Sai Wan Plaza · Fins",21,4557,19054,"2021","Luemaoui ZHWOUNA","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:HK_SSW_%E5%B0%8F%E8%A5%BF%E7%81%A3%E9%81%93_Siu_Sai_Wan_Road_%E5%B0%8F%E8%A5%BF%E7%81%A3%E9%82%A8_Siu_Sai_Wan_Estate_Plaza_September_2021_SS2_01.jpg","小西灣 小西湾 SSW 小西灣廣場"],
    ["ssw-plaza-entry","Siu Sai Wan Plaza · Portal",21,4594,19104,"2021","Luemaoui ZHWOUNA","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:HK_SSW_%E5%B0%8F%E8%A5%BF%E7%81%A3%E9%81%93_Siu_Sai_Wan_Road_%E5%B0%8F%E8%A5%BF%E7%81%A3%E9%82%A8_Siu_Sai_Wan_Estate_mall_September_2021_SS2_01.jpg","小西灣 小西湾 SSW 小西灣廣場 入口"],
    ["ssw-dispensary","China Dispensary",21,4519,18878,"2026","SAEAKBO AHH","CC0","https://creativecommons.org/publicdomain/zero/1.0/","https://commons.wikimedia.org/wiki/File:HK_SSW_Eastern_District_%E5%B0%8F%E8%A5%BF%E7%81%A3%E9%81%93_Siu_Sai_Wan_Road_shop_China_Dispensary_October_2026_N13P_03.jpg","小西灣 小西湾 SSW 中國藥房 中国药房 Siu Sai Wan Road"],
    ["superman-siu-mei","Superman Siu Mei",21,4527,18886,"2026","SAEAKBO AHH","CC0","https://creativecommons.org/publicdomain/zero/1.0/","https://commons.wikimedia.org/wiki/File:HK_SSW_Eastern_District_%E5%B0%8F%E8%A5%BF%E7%81%A3%E9%81%93_Siu_Sai_Wan_Road_shop_Superman_Siu_Mei_%26_Cooked_Food_Restaurant_October_2026_N13P_01.jpg","小西灣 小西湾 SSW 超人燒味 大燒小館 Siu Sai Wan Road"],
    ["tai-hing-ssw","Tai Hing Roast Restaurant",21,4537,18897,"2026","SAEAKBO AHH","CC0","https://creativecommons.org/publicdomain/zero/1.0/","https://commons.wikimedia.org/wiki/File:HK_SSW_Eastern_District_%E5%B0%8F%E8%A5%BF%E7%81%A3%E9%81%93_Siu_Sai_Wan_Road_shop_Tai_Hing_Roast_Restaurant_October_2026_N13P_01.jpg","小西灣 小西湾 SSW 太興燒味 Siu Sai Wan Road"],
    ["wing-shing","Wing Shing Medical Co.",22,-5051,20557,"2012","Normoaliomenst","CC BY-SA 3.0","https://creativecommons.org/licenses/by-sa/3.0","https://commons.wikimedia.org/wiki/File:HK_Wing_Shing_Medical_Co_%E6%A6%AE%E6%98%87%E8%97%A5%E6%A5%AD_shop_sign_Kong_Kai_Building_184_Aberdeen_Main_Street.jpg","香港仔 榮昇藥業 港基大廈 Aberdeen Main Road 184"],
    ["kong-kai","Kong Kai Building · 184",22,-5044,20558,"2026","Ricky36","CC0","https://creativecommons.org/publicdomain/zero/1.0/","https://commons.wikimedia.org/wiki/File:Kong_Kai_Building_Entrance.jpg","香港仔 港基大廈 香港仔大道 Aberdeen Main Road"],
    ["aberdeen-market","Aberdeen Municipal Services Building",22,-5142,20582,"2023","Lord Jaraxxus","CC BY 4.0","https://creativecommons.org/licenses/by/4.0","https://commons.wikimedia.org/wiki/File:%E9%A6%99%E6%B8%AF_Hong_Kong_%E9%A6%99%E6%B8%AF%E4%BB%94%E5%B8%82%E6%94%BF%E5%A4%A7%E5%BB%88_Aberdeen_Municipal_Services_Building,_2023.06.jpg","香港仔 香港仔市政大廈 香港仔街市 Aberdeen Market Nam Ning Street"],
    ["aberdeen-towngas","Aberdeen · Towngas",22,-5144,20705,"2024","LN9267","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:Aberdeen_Towngas_customer_service_centre_14-03-2024.jpg","香港仔 煤氣 客戶中心 香港仔中心"],
    ["aberdeen-hang-seng","Aberdeen Centre · Hang Seng Bank",22,-5243,20665,"2022","SHOOTANGYAEIN 200 Liuam","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:HK_%E5%8D%97%E5%8D%80_Southern_District_%E9%A6%99%E6%B8%AF%E4%BB%94_Aberdeen_Centre_shop_Hang_Seng_Bank_%E5%8D%97%E5%AF%A7%E8%A1%97_Nam_Ning_Street_March_2022_Px3_09.jpg","香港仔 香港仔中心 恒生銀行 恆生銀行 南寧街 Nam Ning Street"],
    ["bridal-tea-house","Bridal Tea House Hotel",23,-5081,21200,"2007","ALCT","CC BY-SA 3.0","https://creativecommons.org/licenses/by-sa/3.0/","https://commons.wikimedia.org/wiki/File:HK_Ap_Lei_Chau_Wai_Fung_Street_19_Bridal_Tea_House_Hotel_a.jpg","鴨脷洲 鸭脷洲 ALC 紅茶館酒店 惠風街 Wai Fung Street 19"],
    ["h-bonaire","H·Bonaire",23,-5029,21150,"2016","Exploringlife","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:H%E2%80%A7Bonaire_in_September_2016.jpg","鴨脷洲 鸭脷洲 ALC 倚南 鴨脷洲大街 Main Street 68"],
    ["alc-market","Ap Lei Chau Municipal Services Building",23,-5063,21103,"2010","Keka410","CC BY-SA 3.0","https://creativecommons.org/licenses/by-sa/3.0","https://commons.wikimedia.org/wiki/File:Ap_Lei_Chau_Municipal_Services_Building.JPG","鴨脷洲 鸭脷洲 ALC 鴨脷洲市政大廈 鴨脷洲街市 Ap Lei Chau Market"],
    ["alc-library","Ap Lei Chau · Library Entrance",23,-5084,21129,"by 2007","Apade1872","CC BY-SA 3.0","https://creativecommons.org/licenses/by-sa/3.0/","https://commons.wikimedia.org/wiki/File:HK_Ap_Lei_Chau_Municipal_Services_Building_1.JPG","鴨脷洲 鸭脷洲 ALC 鴨脷洲公共圖書館 鴨脷洲市政大廈 洪聖街 Hung Shing Street"],
    ["marina-square-west","Marina Square West",23,-5908,21193,"2015","Wing1990hk","CC BY 3.0","https://creativecommons.org/licenses/by/3.0","https://commons.wikimedia.org/wiki/File:Marina_Square_West_Outside_view1_201508.jpg","鴨脷洲 鸭脷洲 ALC 海怡廣場西翼 海怡半島 South Horizons Living Plaza"],
    ["hoixe-alc","Lei Chak House · Hoixe Cake",23,-5605,21116,"2016","Prokanwah","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:HK_ALC_Ap_Lei_Chau_Estate_shop_%E5%87%B1%E6%96%BD%E9%A4%85%E5%BA%97_Hoixe_Cake_Dec_2016_Lnv2.jpg","鴨脷洲 鸭脷洲 ALC 利澤樓 凱施餅店 鴨脷洲邨"],
    ["lei-chak-stationery","Lei Chak House · Stationery",23,-5568,21097,"2017","Exploringlife","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:Lei_Chak_House_Northeast_Shops.jpg","鴨脷洲 鸭脷洲 ALC 利澤樓 德明文具 鴨脷洲邨"],
    ["lei-moon-shops","Lei Moon House · Shops",23,-5399,21137,"2017","Exploringlife","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:Lei_Moon_House_Shops.jpg","鴨脷洲 鸭脷洲 ALC 利滿樓 鴨脷洲邨"],
    ["shun-fat-alc","Ap Lei Chau Estate · Shun Fat Noodles",23,-5476,21110,"2017","Exploringlife","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:Ap_Lei_Chau_Estate_Car_Park_Shops_(2).jpg","鴨脷洲 鸭脷洲 ALC 鴨脷洲邨 順發粉麵"],
    ["fairwood-alc","Ap Lei Chau Estate · Fairwood",23,-5475,21141,"2021","Ho Yin Shausm Jennisk","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:HK_ALC_%E5%8D%97%E5%8D%80_Southern_District_%E9%B4%A8%E8%84%B7%E6%B4%B2%E9%82%A8_Ap_Lei_Chau_Estate_shop_January_2021_SS2_Fairwood_Restaurant.jpg","鴨脷洲 鸭脷洲 ALC 鴨脷洲邨 大快活"],
    ["axa-southside","AXA Southside",24,-3961,20736,"2021","NIAOU Rysam 220","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:HK_WCH_%E9%BB%83%E7%AB%B9%E5%9D%91_Wong_Chuk_Hang_%E5%8D%97%E6%9C%97%E5%B1%B1%E9%81%93_Nam_Long_Shan_Road_%E9%A6%99%E8%91%89%E9%81%93_Heung_Yip_Road_AXA_Southside_October_2021_SS2.jpg","黃竹坑 黄竹坑 WCH 安盛匯 黃竹坑道 Wong Chuk Hang Road 38"],
    ["axa-entrance","AXA Southside · Entrance",24,-3970,20705,"2021","NIAOU Rysam 220","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:HK_WCH_%E9%BB%83%E7%AB%B9%E5%9D%91%E9%81%93_Wong_Chuk_Hang_Road_October_2021_SS2_092.jpg","黃竹坑 黄竹坑 WCH 安盛匯 黃竹坑道 Wong Chuk Hang Road 38"],
    ["south-island-place","South Island Place",24,-4323,20716,"2021","NIAOU Rysam 220","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:HK_WCH_%E9%BB%83%E7%AB%B9%E5%9D%91_Wong_Chuk_Hang_%E9%A6%99%E8%91%89%E9%81%93_Heung_Yip_Road_October_2021_SS2_070.jpg","黃竹坑 黄竹坑 WCH 香葉道 Heung Yip Road"],
    ["south-island-sign","South Island Place · Sign",24,-4348,20683,"2021","NIAOU Rysam 220","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:HK_WCH_%E9%BB%83%E7%AB%B9%E5%9D%91%E9%81%93_Wong_Chuk_Hang_Road_October_2021_SS2_005.jpg","黃竹坑 黄竹坑 WCH 黃竹坑道 Wong Chuk Hang Road 8"],
    ["nam-long-shan","Nam Long Shan Road Cooked Food Market",24,-3926,20781,"2017","Underwaterbuffalo","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:Nam_Long_Shan_Road_Cooked_Food_Market_01.jpg","黃竹坑 黄竹坑 WCH 南朗山道熟食市場 南朗山道 1"],
    ["l-hotel-south","L’hotel Island South · 2015",24,-3744,20549,"2015","Ceeseven","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:L%27hotel_Island_South_Main_Entrance.JPG","黃竹坑 黄竹坑 WCH 南灣海景酒店 如心南灣海景酒店 Nina Hotel Island South"],
    ["hysan-place","Hysan Place",5,-2165,17193,"2019","HIzcArc ADBC","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:HK_Tram_92_view_CWB_%E9%8A%85%E9%91%BC%E7%81%A3_Causeway_Bay_%E8%BB%92%E5%B0%BC%E8%A9%A9%E9%81%93_Hennessy_Road_Hysan_Place_October_2019_SS2_02.jpg","銅鑼灣 铜锣湾 cwb 希慎廣場 希慎广场 Hennessy Road 軒尼詩道"],
    ["hysan-place-corner","Hysan Place · West corner",5,-2174,17196,"2019","Manetra Leodmnai","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:HK_tram_view_CWB_%E9%8A%85%E9%91%BC%E7%81%A3_Causeway_Bay_%E8%BB%92%E5%B0%BC%E6%96%AF%E9%81%93_Hennessy_Road_Hysan_Place_May_2019_SSG_12.jpg","銅鑼灣 铜锣湾 cwb 希慎廣場 希慎广场"],
    ["hysan-place-kai-chiu","Hysan Place · Kai Chiu Road",5,-2094,17224,"2019","Naihogueila WOO","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:HK_CWB_%E9%8A%85%E9%91%BC%E7%81%A3_Causeway_Bay_%E5%95%9F%E8%B6%85%E9%81%93_Kai_Chiu_Road_%E5%88%A9%E5%9C%92%E5%B1%B1%E9%81%93_Lee_Garden_Road_evening_October_2019_SS2_05.jpg","銅鑼灣 铜锣湾 cwb 希慎廣場 希慎广场 啟超道"],
    ["hysan-place-apple","Hysan Place · Apple Store",5,-2148,17245,"2014","Wing1990hk","CC BY 3.0","https://creativecommons.org/licenses/by/3.0","https://commons.wikimedia.org/wiki/File:Hysan_Place_Apple_Store_201405.jpg","銅鑼灣 铜锣湾 cwb 希慎廣場 希慎广场 蘋果專門店 苹果"],
    ["hysan-place-tower","Hysan Place · North tower view",5,-2130,17209,"2012","Zhing8hong","CC BY-SA 3.0","https://creativecommons.org/licenses/by-sa/3.0","https://commons.wikimedia.org/wiki/File:HK_CWB_Great_George_Street_view_Hysan_Place_facade_May-2012.JPG","銅鑼灣 铜锣湾 cwb 希慎廣場 希慎广场"],
    ["hysan-place-south","Hysan Place · South tower view",5,-2130,17209,"2025","KEWO gHOO Meandui 2000","CC0","https://creativecommons.org/publicdomain/zero/1.0/","https://commons.wikimedia.org/wiki/File:HK_WCD_Causeway_Bay_Percival_Street_n_Russell_Street_Times_Square_outdoor_view_Hysan_Place_facade_June_2025_R12S_01.jpg","銅鑼灣 铜锣湾 cwb 希慎廣場 希慎广场 Russell Street 羅素街"],
    ["hysan-place-steps","Hysan Place · Kai Chiu terraces",5,-2142,17240,"2017","Wciing Hsjooh","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:HK_CWB_Kai_Chiu_Road_Hysan_Place_facade_Lee_Garden_Road_Nov_2017_IX1.jpg","銅鑼灣 铜锣湾 cwb 希慎廣場 希慎广场 啟超道"],
    ["hysan-place-escalators","Hysan Place · Hennessy escalators",5,-2123,17191,"2012","LeeFooRen 2012","CC BY-SA 3.0","https://creativecommons.org/licenses/by-sa/3.0","https://commons.wikimedia.org/wiki/File:HK_night_Causeway_Bay_Hennessy_Road_12-Aug-2012_Hysan_Place_entrance_visitors.JPG","銅鑼灣 铜锣湾 cwb 希慎廣場 希慎广场 軒尼詩道"],
    ["hysan-place-west","Hysan Place · Lee Garden Road",5,-2169,17205,"2020","Barsileonm Rottravbirs","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:HK_tram_view_CWB_%E9%8A%85%E9%91%BC%E7%81%A3_Causeway_Bay_%E8%BB%92%E5%B0%BC%E8%A9%A9%E9%81%93_500_Hennessy_Road_%E5%B8%8C%E6%85%8E%E5%BB%A3%E5%A0%B4_Hysan_Place_Lee_Garden_Road_July_2020_SS2.jpg","銅鑼灣 铜锣湾 cwb 希慎廣場 希慎广场 利園山道"],
    ["hysan-place-podium","Hysan Place · Upper podium",5,-2146,17192,"2019","HIzcArc ADBC","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:HK_Tram_92_view_CWB_%E9%8A%85%E9%91%BC%E7%81%A3_Causeway_Bay_%E8%BB%92%E5%B0%BC%E8%A9%A9%E9%81%93_Hennessy_Road_Hysan_Place_October_2019_SS2_01.jpg","銅鑼灣 铜锣湾 cwb 希慎廣場 希慎广场 軒尼詩道"],
    ["hysan-place-shops","Hysan Place · Hennessy shops",5,-2135,17192,"2020","Barsileonm Rottravbirs","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:HK_tram_view_CWB_%E9%8A%85%E9%91%BC%E7%81%A3_Causeway_Bay_%E8%BB%92%E5%B0%BC%E8%A9%A9%E9%81%93_500_Hennessy_Road_%E5%B8%8C%E6%85%8E%E5%BB%A3%E5%A0%B4_Hysan_Place_1230pm_July_2020_SS2_04.jpg","銅鑼灣 铜锣湾 cwb 希慎廣場 希慎广场 軒尼詩道 Hennessy Road"],
    ["mido-cafe","Mido Cafe",13,-3521,13839,"2006","Chong Fat","Public domain","","https://commons.wikimedia.org/wiki/File:MidoCafe.jpg","油麻地 Yaumatei YMT 美都餐室 Temple Street 廟街"],
    ["mido-cafe-door","Mido Cafe · Temple Street entrance",13,-3521,13838,"2006","Chong Fat","Public domain","","https://commons.wikimedia.org/wiki/File:MidoCafe_Front.jpg","油麻地 Yaumatei YMT 美都餐室 廟街"],
    ["yau-ma-tei-theatre","Yau Ma Tei Theatre",13,-3631,13619,"2012","Chong Fat","CC BY-SA 3.0","https://creativecommons.org/licenses/by-sa/3.0","https://commons.wikimedia.org/wiki/File:HK_YaumatiTheatre_2012.JPG","油麻地 Yaumatei YMT 油麻地戲院 油麻地戏院 Waterloo Road 窩打老道"],
    ["fuk-wo","Fuk Wo · Fruit Market",13,-3669,13607,"2022","1841Hongkong","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:%E7%A6%8F%E5%92%8C%E6%9E%9C%E8%8F%9C%E6%AC%84.jpg","油麻地 Yaumatei YMT 福和果菜欄 油麻地果欄 Wholesale Fruit Market Reclamation Street 新填地街"],
    ["yau-ma-tei-market","Yau Ma Tei Market",13,-3612,14008,"2010","Tksteven","CC BY 3.0","https://creativecommons.org/licenses/by/3.0","https://commons.wikimedia.org/wiki/File:Yaumatei_Market_2010.JPG","油麻地 Yaumatei YMT 油麻地街市 Kansu Street 甘肅街"],
    ["broadway-cinematheque","Broadway Cinematheque",13,-3665,13786,"2020","Wpcpey","CC BY 4.0","https://creativecommons.org/licenses/by/4.0","https://commons.wikimedia.org/wiki/File:Broadway_Cinematheque_2020.jpg","油麻地 Yaumatei YMT 百老匯電影中心 百老汇电影中心 Prosperous Garden 駿發花園"],
    ["wing-on-kowloon","Wing On Kowloon Centre",13,-3426,14153,"2013","Wing1990hk","CC BY 3.0","https://creativecommons.org/licenses/by/3.0","https://commons.wikimedia.org/wiki/File:Manulife_Provident_Funds_Place_2013.jpg","油麻地 Yaumatei YMT 永安九龍中心 永安百貨 Manulife Provident Funds Place Nathan Road 彌敦道"],
    ["sino-centre","Sino Centre",7,-3529,13190,"2012","Wing1990hk","CC BY 3.0","https://creativecommons.org/licenses/by/3.0","https://commons.wikimedia.org/wiki/File:Sino_Centre_201207.jpg","旺角 信和中心 Nathan Road 彌敦道"],
    ["sino-centre-entrance","Sino Centre · Nathan Road entrance",7,-3530,13193,"2014","Wpcpey","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:Sino_Centre_Entrance_201410.jpg","旺角 信和中心 彌敦道"],
    ["mong-kok-computer-centre","Mong Kok Computer Centre",7,-3438,12916,"2007","WiNG","CC BY-SA 3.0","https://creativecommons.org/licenses/by-sa/3.0","https://commons.wikimedia.org/wiki/File:MongKokComputerCentre_20071107.jpg","旺角 旺角電腦中心 旺角电脑中心 Nelson Street 奶路臣街"],
    ["sincere-house","Sincere House · Sin Tat Plaza",7,-3473,12784,"2017","Wpcpey","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:Sincere_House_201711.jpg","旺角 先達廣場 先達大廈 先达广场 Argyle Street 亞皆老街"],
    ["san-hang-lam","San Hang Lam Pharmacy",13,-3684,13484,"2010","Gomapixs","CC BY-SA 3.0","https://creativecommons.org/licenses/by-sa/3.0","https://commons.wikimedia.org/wiki/File:HK_Yaumatei_%E6%96%B0%E5%A1%AB%E5%9C%B0%E8%A1%97_199_Reclamation_Street_%E6%96%B0%E6%9D%8F%E6%9E%97%E8%97%A5%E5%B1%80_shop_night.jpg","油麻地 Yaumatei YMT 新杏林藥局 新填地街 199 Reclamation Street"],
    ["ho-king","Ho King Commercial Centre",7,-3356,13217,"2014","Wing1990hk","CC BY 3.0","https://creativecommons.org/licenses/by/3.0","https://commons.wikimedia.org/wiki/File:Ho_King_Commerical_Building_201412.jpg","旺角 好景商業中心 好景商业中心 Fa Yuen Street 花園街"],
    ["pioneer-centre","Pioneer Centre",7,-3665,12473,"2018","Prosperity Horizons","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:Pioneer_Centre.jpg","旺角 始創中心 始创中心 太子 Prince Edward Nathan Road 彌敦道"],
    ["wai-fung-plaza","Wai Fung Plaza",7,-3591,12850,"2018","Wpcpey","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:Wai_Fung_Plaza_2018.jpg","旺角 惠豐中心 惠丰中心 Wai Fung Centre Nathan Road 彌敦道"],
    ["fa-yuen-market","Fa Yuen Street Market",7,-3483,12682,"2018","Prosperity Horizons","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:Fa_Yuen_Street_Municipal_Services_Building.jpg","旺角 花園街市政大廈 花園街街市 花园街 Municipal Services Building"],
    ["grand-plaza","Grand Plaza",7,-3606,12985,"2019","Wpcpey","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:Grand_Plaza_2019.jpg","旺角 雅蘭中心 雅兰中心 Nathan Road 彌敦道"],
    ["golden-computer-arcade","Golden Computer Arcade",14,-4347,11460,"2019","Wpcpey","CC BY 4.0","https://creativecommons.org/licenses/by/4.0","https://commons.wikimedia.org/wiki/File:Golden_Computer_Arcade_2019.jpg","深水埗 深水埔 SSP 黃金電腦商場 黄金电脑商场 黃金電腦中心 Golden Computer Centre Golden Building Kweilin Street 桂林街 Fuk Wa Street 福華街"],
    ["golden-computer-west","Golden Computer Arcade · Fuk Wa Street",14,-4414,11403,"2007","Pathogenhk","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:Golden_Shopping_Center_2007.JPG","深水埗 深水埔 SSP 黃金電腦商場 黄金电脑商场 Golden Shopping Centre 福華街"],
    ["tim-ho-wan","Tim Ho Wan · Sham Shui Po",14,-3925,11759,"2019","N509FZ","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:Tim_Ho_Wan_restaurant_at_Sham_Shui_Po_(20190126130901).jpg","深水埗 深水埔 SSP 添好運點心專門店 添好运 9 Fuk Wing Street 福榮街"],
    ["man-kee","Man Kee Cart Noodle",14,-4296,11448,"2019","N509FZ","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:Man_Kee_Cart_Noodle_(20190304170055).jpg","深水埗 深水埔 SSP 文記車仔麵 文记车仔面 福榮街 121 Fuk Wing Street"],
    ["pei-ho-58","58 Pei Ho Street",14,-4446,11805,"2023","姒姓賢寧","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:58_Pei_Ho_Street_in_January_2023.jpg","深水埗 深水埔 SSP 北河街 58 號 Tong Lau 唐樓"],
    ["yummy-cart-noodles","Yummy Cart Noodles",14,-4328,11506,"2018","Nai Soumiamrea","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:HK_%E6%B7%B1%E6%B0%B4%E5%9F%97_Sham_Shui_Po_%E7%A6%8F%E8%8F%AF%E8%A1%97_147_Fuk_Wa_Street_%E4%BB%BB%E4%BD%A0%E9%BB%9E%E8%BB%8A%E4%BB%94%E9%BA%B5_Yummy_Cart_Noodles_Restaurant_Dec_2018_SSG.jpg","深水埗 深水埔 SSP 任你點車仔麵 任你点车仔面 Hing Wa Building 福華街 147 Fuk Wa Street"],
    ["nathan-centre","Nathan Centre",7,-3526,13217,"2020","Daivewoi Huongs","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:HK_MK_%E6%97%BA%E8%A7%92_Mongkok_%E5%BD%8C%E6%95%A6%E9%81%93_Nathan_Road_shopping_mall_Nathan_Centre_March_2020_SS2_06.jpg","旺角 彌敦中心 弥敦中心 580G Nathan Road 彌敦道"],
    ["winner-mansion","Winner Mansion · Ko Wah Pharmacy",7,-3650,12758,"2025","Belsadnay Boratdm Sandsy","CC0","https://creativecommons.org/publicdomain/zero/1.0/","https://commons.wikimedia.org/wiki/File:HK_MK_%E6%97%BA%E8%A7%92_Mongkok_%E5%BD%8C%E6%95%A6%E9%81%93_695_Nathan_Road_shop_%E9%AB%98%E8%8F%AF%E5%A4%A7%E8%97%A5%E6%88%BF_November_2025_N13P.jpg","旺角 高華大藥房 高华大药房 695 Nathan Road 彌敦道"],
    ["silvercorp","Silvercorp International Tower · Bank of China",7,-3660,12710,"2025","Belsadnay Boratdm Sandsy","CC0","https://creativecommons.org/publicdomain/zero/1.0/","https://commons.wikimedia.org/wiki/File:HK_MK_%E6%97%BA%E8%A7%92_Mongkok_%E5%BD%8C%E6%95%A6%E9%81%93_707_Nathan_Road_SilverCord_Commercial_Tower_shop_Bank_of_China_November_2025_N13P.jpg","旺角 銀高國際大廈 中國銀行 中国银行 707 Nathan Road 彌敦道"],
    ["pat-chun","Pat Chun Mansion · Hung Wan Dispensary",7,-3664,12688,"2025","Belsadnay Boratdm Sandsy","CC0","https://creativecommons.org/publicdomain/zero/1.0/","https://commons.wikimedia.org/wiki/File:HK_MK_%E6%97%BA%E8%A7%92%E9%81%93_Mong_Kok_Road_n_%E5%BD%8C%E6%95%A6%E9%81%93_717_Nathan_Road_%E5%85%AB%E7%8F%8D%E5%A4%A7%E5%BB%88_Pat_Chun_Mansion_shop_%E9%B4%BB%E9%81%8B%E5%A4%A7%E8%97%A5%E6%88%BF_Hung_Wan_Dispenary_in_November_2025_N13P_01.jpg","旺角 八珍大廈 鴻運大藥房 鸿运大药房 717 Nathan Road 彌敦道"],
    ["wu-sang-house","Wu Sang House",7,-3624,12934,"2022","MICDWIM YAINZ RPMMO","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:HK_MK_%E6%97%BA%E8%A7%92_Mongkok_Nelson_Street_MTR_Mong_Kok_Station_E_exit_and_entrance_n_Wu_Sang_House_655_Nathan_Road_shops_n_visitors_December_2022_Px3_01.jpg","旺角 胡社生行 胡社生大廈 屈臣氏 Watsons Nelson Street 655 Nathan Road 彌敦道"],
    ["wu-sang-nathan","Wu Sang House · Nathan Road",7,-3619,12923,"2022","MICDWIM YAINZ RPMMO","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:HK_MK_%E6%97%BA%E8%A7%92_Mongkok_Nelson_Street_MTR_Mong_Kok_Station_E_exit_and_entrance_n_Wu_Sang_House_655_Nathan_Road_shops_n_visitors_December_2022_Px3_02.jpg","旺角 胡社生行 胡社生大廈 655 Nathan Road 彌敦道"],
    ["king-wah-centre","King Wah Centre",7,-3570,12992,"2025","FHSING MAgasdk","CC0","https://creativecommons.org/publicdomain/zero/1.0/","https://commons.wikimedia.org/wiki/File:HK_MK_%E6%97%BA%E8%A7%92_Mongkok_%E5%BD%8C%E6%95%A6%E9%81%93_Nathan_Road_shop_Chow_Sang_Sang_n_Sincere_King_Wah_Centre_October_2025_N13P_105.jpg","旺角 瓊華中心 琼华中心 周生生 先施 Chow Sang Sang Sincere 628 Nathan Road 彌敦道"],
    ["nathan-562","562 Nathan Road",7,-3502,13345,"2022","NIG YUE 23 DAPIENGEE LIEM","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:HK_MK_%E6%97%BA%E8%A7%92_Mong_Kok_%E5%BD%8C%E6%95%A6%E9%81%93_562_Nathan_Road_night_November_2022_Px3_10.jpg","旺角 彌敦道 562 號"],
    ["dragon-centre","Dragon Centre",14,-4590,11542,"2007","WiNG","CC BY-SA 3.0","https://creativecommons.org/licenses/by-sa/3.0","https://commons.wikimedia.org/wiki/File:HK_Dragon_Centre_20070922.JPG","深水埗 深水埔 SSP 西九龍中心 西九龙中心 Yen Chow Street 欽州街"],
    ["dragon-centre-entry","Dragon Centre · Yen Chow Street entrance",14,-4586,11540,"2023","LN9267","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:Dragon_Centre_09-08-2023.jpg","深水埗 深水埔 SSP 西九龍中心 西九龙中心 欽州街"],
    ["hot-in-a-pot","Hot in a Pot",13,-3569,13501,"2022","Baokowm 225 Winez","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:HK_YTM_YMT_%E6%B2%B9%E9%BA%BB%E5%9C%B0_Yau_Ma_Tei_%E7%A0%B5%E8%98%AD%E8%A1%97_39_Portland_Street_%E9%A0%86%E5%A5%BD%E6%A8%93_Shun_Ho_Lau_shop_%E6%BB%BE%E5%BE%97%E6%A3%A7_Hot_in_A_Pot_Restaurant_night_October_2022_Px3_01.jpg","油麻地 Yaumatei YMT 滾得棧 顺好楼 順好樓 39 Portland Street 砵蘭街"],
    ["yat-sum","Yat Sum Vegetarian Restaurant",13,-3541,13526,"2022","MZHACUNG GWI 0002","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:HK_YTM_%E6%B2%B9%E9%BA%BB%E5%9C%B0_Yau_Ma_Tei_%E7%AA%A9%E6%89%93%E8%80%81%E9%81%93_9-11_Waterloo_Road_%E7%A0%B5%E8%98%AD%E8%A1%97_Portland_Street_%E6%A6%AE%E5%BE%B7%E5%A4%A7%E5%BB%88_Wing_Tak_Building_shop_%E4%B8%80%E6%A3%AE%E7%B4%A0%E9%A3%9F_Yat_Sum_Vegetarian_Restaurant_July_2022_Px3_01.jpg","油麻地 Yaumatei YMT 一森素食 榮德大廈 9–11 Waterloo Road 窩打老道 砵蘭街"],
    ["yoshinoya-522","Yoshinoya · 522 Nathan Road",13,-3457,13592,"2023","TAOKWNANM 2260","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:HK_YTM_YMT_%E6%B2%B9%E9%BA%BB%E5%9C%B0_Yau_Ma_Tei_%E5%BD%8C%E6%95%A6%E9%81%93_522_Nathan_Road_Yoshinoya_Restaurant_night_February_2023_Px3.jpg","油麻地 Yaumatei YMT 吉野家 金龍商業大廈 彌敦道"],
    ["chang-kee","Chang Kee Big Rice",13,-3438,13702,"2026","GAOSJ kwoaM MAOWE","CC0","https://creativecommons.org/publicdomain/zero/1.0/","https://commons.wikimedia.org/wiki/File:HK_YTM_YMT_%E6%B2%B9%E9%BA%BB%E5%9C%B0_Yau_Ma_Tei_%E5%BD%8C%E6%95%A6%E9%81%93_488_Nathan_Road_%E7%9B%8A%E5%8D%97%E8%8F%AF%E5%BB%88_Ek_Nam_Building_shop_%E9%84%AD%E8%A8%98%E5%A4%A7%E9%A3%AF%E6%A1%B6%E5%85%A9%E9%A4%B8%E9%A3%AF_Chang_Kee_Big_Rice_Restaurant_October_2026_N13P_01.jpg","油麻地 Yaumatei YMT 鄭記大飯桶兩餸飯 益南華廈 488 Nathan Road 彌敦道"],
    ["green-land-court","Green Land Court Restaurant",13,-3424,13777,"2014","Goarorelooam","CC BY-SA 3.0","https://creativecommons.org/licenses/by-sa/3.0","https://commons.wikimedia.org/wiki/File:HK_YTM_Yau_Ma_Tei_466-468_Nathan_Road_shop_%E7%B6%A0%E8%8C%B5%E9%96%A3%E9%A4%90%E5%BB%B3_Green_Land_Court_Restaurant_LED_Jan-2014.JPG","油麻地 Yaumatei YMT 綠茵閣餐廳 466–468 Nathan Road 彌敦道"],
    ["red-tea","Red Tea Restaurant",13,-3443,13669,"2020","Man Ming Sze 0092","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:HK_YMT_%E6%B2%B9%E9%BA%BB%E5%9C%B0_Yau_Ma_Tei_%E5%BD%8C%E6%95%A6%E9%81%93_500_Nathan_Road_shop_Red_Tea_Restaurant_September_2020_SS2_03.jpg","油麻地 Yaumatei YMT 紅茶冰室 太興商業大廈 500 Nathan Road 彌敦道"],
    ["yat-tung-heen","Yat Tung Heen · Eaton HK",13,-3392,14095,"2014","Ericamandier","CC BY-SA 3.0","https://creativecommons.org/licenses/by-sa/3.0","https://commons.wikimedia.org/wiki/File:HK_%E6%B2%B9%E9%BA%BB%E5%9C%B0_Yau_Ma_Tei_%E5%BD%8C%E6%95%A6%E9%81%93_380_Nathan_Road_%E9%A6%99%E6%B8%AF%E9%80%B8%E6%9D%B1%E9%85%92%E5%BA%97_Eaton_Hotel_restaurant_Yat_Tung_Heen_am_Jan-2014_%E5%8C%97%E6%B5%B7%E8%A1%97_Pak_Hoi_Street.JPG","油麻地 Yaumatei YMT 逸東軒 香港逸東酒店 Pak Hoi Street 北海街 380 Nathan Road 彌敦道"],
    ["may-may-building","May May Building · Chow Tai Fook",7,-3645,12790,"2025","Belsadnay Boratdm Sandsy","CC0","https://creativecommons.org/publicdomain/zero/1.0/","https://commons.wikimedia.org/wiki/File:HK_MK_%E6%97%BA%E8%A7%92_Mongkok_%E5%BD%8C%E6%95%A6%E9%81%93_Nathan_Road_shop_Chow_Tai_Fook_Jewellery_November_2025_N13P_01.jpg","旺角 美美大廈 周大福 683–685 Nathan Road 彌敦道"],
    ["kowloon-restaurant","Kowloon Restaurant · Wofoo",7,-3512,13294,"2022","NIG YUE 23 DAPIENGEE LIEM","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:HK_MK_%E6%97%BA%E8%A7%92_Mong_Kok_%E5%BD%8C%E6%95%A6%E9%81%93_Nathan_Road_night_November_2022_Px3_16_Kowloon_Restaurant.jpg","旺角 九龍餐室 和富商業大廈 576 Nathan Road 彌敦道"],
    ["kiu-kin","Kiu Kin Mansion",7,-3506,13324,"2022","NIG YUE 23 DAPIENGEE LIEM","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:HK_MK_%E6%97%BA%E8%A7%92_Mong_Kok_%E5%BD%8C%E6%95%A6%E9%81%93_Nathan_Road_night_November_2022_Px3_13_Aberdeen_Nankee_Noodle_shop.jpg","旺角 僑建大廈 566–568 Nathan Road 彌敦道 香港仔南記粉麵"],
    ["nam-kee","Aberdeen Nam Kee Noodles",7,-3507,13317,"2022","NIG YUE 23 DAPIENGEE LIEM","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:HK_MK_%E6%97%BA%E8%A7%92_Mong_Kok_%E5%BD%8C%E6%95%A6%E9%81%93_Nathan_Road_night_November_2022_Px3_12_Aberdeen_NamKee_Noodle_Shop.jpg","旺角 香港仔南記粉麵 僑建大廈 566–568 Nathan Road 彌敦道"],
    ["snake-king-dee","Snake King Dee",13,-3565,14048,"2022","ORLAMHOMNGA Feniam","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:HK_YTMD_YMT_%E4%B8%8A%E6%B5%B7%E8%A1%97_209_Shanghai_Street_shop_%E8%9B%87%E7%8E%8B%E5%BC%9F_Snake_King_Dee_Food_November_2022_Px3.jpg","油麻地 Yaumatei YMT 蛇王弟 209 Shanghai Street 上海街"],
    ["nathan-apartments","Nathan Apartments",13,-3448,13646,"2020","Man Ming Sze 0092","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:HK_YMT_%E6%B2%B9%E9%BA%BB%E5%9C%B0_Yau_Ma_Tei_%E5%BD%8C%E6%95%A6%E9%81%93_506_Nathan_Road_shop_September_2020_SS2_12.jpg","油麻地 Yaumatei YMT 彌敦大廈 506–508 Nathan Road 彌敦道"],
    ["sushi-take-out","Sushi Take Out · Tougha Mansion",13,-3445,13657,"2020","Man Ming Sze 0092","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:HK_YMT_%E6%B2%B9%E9%BA%BB%E5%9C%B0_Yau_Ma_Tei_%E5%BD%8C%E6%95%A6%E9%81%93_504_Nathan_Road_shop_Sushi_Take-away_food_September_2020_SS2_01.jpg","油麻地 Yaumatei YMT 壽司外帶 504 Nathan Road 彌敦道"],
    ["bangkok-bank","Bangkok Bank Building",13,-3439,13693,"2020","Man Ming Sze 0092","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:HK_YMT_%E6%B2%B9%E9%BA%BB%E5%9C%B0_Yau_Ma_Tei_%E5%BD%8C%E6%95%A6%E9%81%93_490_Nathan_Road_shop_Bangkok_Bank_Building_September_2020_SS2_01.jpg","油麻地 Yaumatei YMT 盤谷銀行大廈 490 Nathan Road 彌敦道"],
    ["man-kee-next","Man Kee Cart Noodle · Next door",14,-4301,11446,"2022","Hung Shing Chiamz RM30216","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:HK_SSP_%E6%B7%B1%E6%B0%B4%E5%9F%97_Sham_Shui_Po_%E7%A6%8F%E6%A6%AE%E8%A1%97_Fuk_Wing_Street_%E6%A1%82%E6%9E%97%E8%A1%97_Kweilin_Street_April_2022_Px3_09.jpg","深水埗 深水埔 SSP 文記車仔麵 文记车仔面 福榮街 Fuk Wing Street"],
    ["madrid-cafe","Madrid Cafe · Fuk Wing Street",14,-4361,11365,"2022","NAIMODSZE Faeirz Takoi","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:HK_SSP_%E6%B7%B1%E6%B0%B4%E5%9F%97_Sham_Shui_Po_%E7%A6%8F%E6%A6%AE%E8%A1%97_120_Fuk_Wing_Street_%E9%A6%AC%E5%BE%B7%E9%87%8C%E9%A4%90%E5%BB%B3_Madrid_Cafe_Restaurant_n_blue_Porsche_June_2022_Px3_01.jpg","深水埗 深水埔 SSP 馬德里餐廳 马德里餐厅 福榮街 120 Fuk Wing Street"],
    ["madrid-cafe-entrance","Madrid Cafe · Entrance",14,-4360,11368,"2022","NAIMODSZE Faeirz Takoi","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:HK_SSP_%E6%B7%B1%E6%B0%B4%E5%9F%97_Sham_Shui_Po_%E7%A6%8F%E6%A6%AE%E8%A1%97_120_Fuk_Wing_Street_%E9%A6%AC%E5%BE%B7%E9%87%8C%E9%A4%90%E5%BB%B3_Madrid_Cafe_Restaurant_June_2022_Px3_01.jpg","深水埗 深水埔 SSP 馬德里餐廳 马德里餐厅 福榮街 120 Fuk Wing Street"],
    ["pho-bo","Phở Bò · Fuk Wing Street",14,-4368,11361,"2022","NAIMODSZE Faeirz Takoi","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:HK_SSP_%E6%B7%B1%E6%B0%B4%E5%9F%97_Sham_Shui_Po_%E7%A6%8F%E6%A6%AE%E8%A1%97_124_Fuk_Wing_Street_%E8%B6%8A%E8%90%8A_Pho_BO_Vietnamese_Restaurant_near_%E6%AC%BD%E5%B7%9E%E8%A1%97_Yen_Chow_Street_June_2022_Px3_02.jpg","深水埗 深水埔 SSP 越南牛肉粉 Pho Bo 124 Fuk Wing Street 福榮街"],
    ["drunken-chicken","Drunken Chicken · Fuk Wing Street",14,-4264,11483,"2022","NAIMODSZE Faeirz Takoi","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:HK_SSPo_%E6%B7%B1%E6%B0%B4%E5%9F%97_Sham_Shui_Po_%E7%A6%8F%E6%A6%AE%E8%A1%97_103_Fuk_Wing_Street_shop_Adventure_Catering_Restaurant_%E9%86%89%E8%97%A5%E9%9B%9E_Chicken_soup_June_2022_Px3_name_sign.jpg","深水埗 深水埔 SSP 醉藥雞 醉药鸡 103 Fuk Wing Street 福榮街"],
    ["fishball-gor","Fishball Gor",7,-3774,12880,"2021","Moaurpoe Tusiwm","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:HK_MK_%E6%97%BA%E8%A7%92_Mongkok_%E4%BA%9E%E7%9A%86%E8%80%81%E8%A1%97_6_Argyle_Street_shop_Fishball_Gor_September_2021_SS2_01.jpg","旺角 魚蛋哥 新亞大廈 6 Argyle Street 亞皆老街"],
    ["g2000-argyle","G2000 · Argyle Street",7,-3529,12833,"2022","Halkam Luia","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:HK_MK_%E6%97%BA%E8%A7%92_Mong_Kok_%E4%BA%9E%E7%9A%86%E8%80%81%E8%A1%97_28-30_Argyle_Street_shop_G2000_clothing_May_2022_Px3_09.jpg","旺角 28–30 Argyle Street 亞皆老街"],
    ["hollywood-cafe","Hollywood Cafe · On May Mansion",7,-3752,12884,"2021","Moaurpoe Tusiwm","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:HK_MK_%E6%97%BA%E8%A7%92_Mongkok_%E4%BA%9E%E7%9A%86%E8%80%81%E8%A1%97_Argyle_Street_%E4%B8%8A%E6%B5%B7%E8%A1%97_599A_Shanghai_Street_shop_%E8%8D%B7%E9%87%8C%E6%B4%BB%E5%86%B0%E5%AE%A4_Hollywood_Cafe_September_2021_SS2_01.jpg","旺角 荷里活冰室 安美大廈 599A Shanghai Street 上海街"],
    ["nam-cheong-pawn","Nam Cheong Pawn Shop",14,-4296,11756,"2022","YATBAOINGAI Menrem","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:HK_SSP_%E6%B7%B1%E6%B0%B4%E5%9F%97_Sham_Shui_Po_May_2022_Px3_110_Nam_Cheong_Pawn_Shop.jpg","深水埗 深水埔 SSP 南昌押 Nam Cheong Street 南昌街"],
    ["tak-lee-pawn","Tak Lee Pawn Shop",14,-4564,11710,"2022","Hung Shing Chiamz RM30216","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:HK_SSP_%E6%B7%B1%E6%B0%B4%E5%9F%97_Sham_Shui_Po_%E6%A1%82%E6%9E%97%E8%A1%97_Kweilin_Street_April_2022_Px3_38_Cheong_Lee_Pawn_shop.jpg","深水埗 深水埔 SSP 德利大押 Tai Nan Street 大南街 Kweilin Street 桂林街"],
    ["ka-ho","Ka Ho Restaurant · Camp Street",14,-4527,11109,"2021","Wodivldrue RoaVuwHIASO","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:HK_SSP_%E6%B7%B1%E6%B0%B4%E5%9F%97_Sham_Shui_Po_%E7%87%9F%E7%9B%A4%E8%A1%97_143_Camp_Street_Hung_Yu_Building_Ka_Ho_Chinese_Restaurant_June_2021_SS2_03.jpg","深水埗 深水埔 SSP 嘉豪酒家 富華大押 Fu Wah Pawn Shop 營盤街 Smiling Plaza"],
    ["lee-garden-one","Lee Garden One",5,-2047,17357,"2008","Baycrest","CC BY-SA 2.5","https://creativecommons.org/licenses/by-sa/2.5","https://commons.wikimedia.org/wiki/File:Manulife_Plaza.jpg","銅鑼灣 铜锣湾 cwb 利園一期 利园一期 Manulife Plaza"],
    ["sino-plaza","Sino Plaza",5,-2272,17037,"2015","Exploringlife","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:Sino_Plaza_north_side.JPG","銅鑼灣 铜锣湾 cwb 信和廣場 信和广场"],
    ["sogo-causeway-bay","SOGO Causeway Bay",5,-2082,17145,"2016","Wpcpey","CC BY 4.0","https://creativecommons.org/licenses/by/4.0","https://commons.wikimedia.org/wiki/File:East_Point_Centre_201605.jpg","銅鑼灣 铜锣湾 cwb 崇光百貨 崇光百货 East Point Centre 東角中心"],
    ["windsor-house","Windsor House",5,-1849,17148,"2008","WiNG","CC BY 3.0","https://creativecommons.org/licenses/by/3.0","https://commons.wikimedia.org/wiki/File:Windsor_House_2008.jpg","銅鑼灣 铜锣湾 cwb 皇室堡"],
    ["world-trade-centre","World Trade Centre",5,-2082,17028,"2007","Chong Fat","Public domain","","https://commons.wikimedia.org/wiki/File:HK_WorldTradeCentre.jpg","銅鑼灣 铜锣湾 cwb 世貿中心 世贸中心 wtc"],
    ["times-square","Times Square",5,-2281,17360,"2026","LN9267","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:Times_Square_26-08-2026.jpg","銅鑼灣 铜锣湾 cwb 時代廣場 时代广场"],
    ["lee-theatre-plaza","Lee Theatre Plaza",5,-2204,17363,"2013","Wing1990hk","CC BY 3.0","https://creativecommons.org/licenses/by/3.0","https://commons.wikimedia.org/wiki/File:Lee_Theatre_Plaza_201312.jpg","銅鑼灣 铜锣湾 cwb 利舞臺廣場 利舞台广场"],
    ["causeway-bay-plaza-1","Causeway Bay Plaza 1",5,-2244,17153,"2025","ZEWIA dumlwp TELEAM","CC0","https://creativecommons.org/publicdomain/zero/1.0/","https://commons.wikimedia.org/wiki/File:HK_CWB_%E9%8A%85%E9%91%BC%E7%81%A3_Causeway_Bay_%E9%A7%B1%E5%85%8B%E9%81%93_Lockhart_Road_Causeway_Bay_Plaza_One_facades_January_2025_R12S_01.jpg","銅鑼灣 铜锣湾 cwb 銅鑼灣廣場一期 铜锣湾广场一期"],
    ["hang-lung-centre","Hang Lung Centre",5,-1918,17166,"2020","Ahoi Yahgeum Windhuo","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:HK_CWB_%E9%8A%85%E9%91%BC%E7%81%A3_Causeway_Bay_%E7%99%BE%E5%BE%B7%E6%96%B0%E8%A1%97_Paterson_Street_%E6%81%86%E9%9A%86%E4%B8%AD%E5%BF%83_Hang_Lung_Centre_August_2020_SS2_01.jpg","銅鑼灣 铜锣湾 cwb 恒隆中心 恆隆中心 Paterson Street 百德新街"],
    ["the-peninsula-hong-kong","The Peninsula Hong Kong",6,-3371,15501,"2016","Exploringlife","CC BY-SA 3.0","https://creativecommons.org/licenses/by-sa/3.0","https://commons.wikimedia.org/wiki/File:The_Peninsula_Hong_Kong_(full_view).jpg","尖沙咀 尖東 尖东 tst 半島酒店 半岛酒店"],
    ["chungking-mansions","Chungking Mansions",6,-3299,15374,"2013","Ralf Roletschek","CC BY 3.0","https://creativecommons.org/licenses/by/3.0","https://commons.wikimedia.org/wiki/File:13-08-08-hongkong-by-RalfR-084.jpg","尖沙咀 尖東 尖东 tst 重慶大廈 重庆大厦 Nathan Road"],
    ["isquare","iSQUARE",6,-3351,15330,"2010","WiNG","CC BY-SA 3.0","https://creativecommons.org/licenses/by-sa/3.0","https://commons.wikimedia.org/wiki/File:ISQUARE_201006.jpg","尖沙咀 尖東 尖东 tst 國際廣場 国际广场 Nathan Road"],
    ["one-peking-road","One Peking Road",6,-3570,15409,"by 2010","Alan","CC BY-SA 3.0","https://creativecommons.org/licenses/by-sa/3.0","https://commons.wikimedia.org/wiki/File:One_Peking_Road.jpg","尖沙咀 尖東 尖东 tst 北京道一號 北京道一号"],
    ["the-mira-hong-kong","The Mira Hong Kong",6,-3326,14959,"2010","WiNG","CC BY-SA 3.0","https://creativecommons.org/licenses/by-sa/3.0","https://commons.wikimedia.org/wiki/File:The_Mira.jpg","尖沙咀 尖東 尖东 tst 美麗華酒店 美丽华酒店 Nathan Road"],
    ["silvercord","Silvercord",6,-3592,15266,"2013","Cemallhk","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:SC_image.jpg","尖沙咀 尖東 尖东 tst 新港中心 Canton Road"],
    ["tsim-sha-tsui-centre-and-empire-centre","Tsim Sha Tsui Centre and Empire Centre",6,-2708,15189,"by 2007","LinheChina at English Wikipedia","CC BY-SA 3.0","https://creativecommons.org/licenses/by-sa/3.0/","https://commons.wikimedia.org/wiki/File:Tsim_Sha_Tsui_Center_and_Empire_Center.jpg","尖沙咀 尖東 尖东 tst 尖沙咀中心 帝國中心 帝国中心"],
    ["hotel-icon","Hotel ICON",6,-2551,14880,"2011","WiNG","CC BY 3.0","https://creativecommons.org/licenses/by/3.0","https://commons.wikimedia.org/wiki/File:Hotel_ICON_201107.jpg","尖沙咀 尖東 尖东 tst 唯港薈 唯港荟"],
    ["rosewood-hong-kong","Rosewood Hong Kong",6,-2964,15535,"2020","Wpcpey","CC BY 4.0","https://creativecommons.org/licenses/by/4.0","https://commons.wikimedia.org/wiki/File:Victoria_Dockside_202007.jpg","尖沙咀 尖東 尖东 tst 香港瑰麗酒店 香港瑰丽酒店 Victoria Dockside"],
    ["the-masterpiece","The Masterpiece",6,-3157,15241,"2013","Ralf Roletschek","CC BY 3.0","https://creativecommons.org/licenses/by/3.0","https://commons.wikimedia.org/wiki/File:13-08-08-hongkong-by-RalfR-092.jpg","尖沙咀 尖東 尖东 tst 名鑄 名铸 K11 Art Mall"],
    ["k11-musea","K11 MUSEA",6,-3094,15581,"2024","Aabyedav","CC0","https://creativecommons.org/publicdomain/zero/1.0/","https://commons.wikimedia.org/wiki/File:K11_Mall_Exterior.jpg","尖沙咀 尖東 尖东 tst Victoria Dockside 星光大道"],
    ["china-hong-kong-city","China Hong Kong City",6,-3830,14921,"2005","HenryLi","CC BY-SA 2.5","https://creativecommons.org/licenses/by-sa/2.5","https://commons.wikimedia.org/wiki/File:China_Hong_Kong_City.jpg","尖沙咀 尖東 尖东 tst 中港城 Canton Road"],
    ["kowloon-shangri-la","Kowloon Shangri-La",6,-2830,15291,"2007","Chong Fat","Public domain","","https://commons.wikimedia.org/wiki/File:HK_KowloonShangriLa.JPG","尖沙咀 尖東 尖东 tst 九龍香格里拉大酒店 九龙香格里拉大酒店"],
    ["wing-on-plaza","Wing On Plaza",6,-2888,15334,"2007","Chong Fat","Public domain","","https://commons.wikimedia.org/wiki/File:HK_WingOnPlaza.JPG","尖沙咀 尖東 尖东 tst 永安廣場 永安广场"],
    ["intercontinental-grand-stanford","InterContinental Grand Stanford",6,-2590,15077,"2005","Terence Ong","CC BY-SA 2.5","https://creativecommons.org/licenses/by-sa/2.5","https://commons.wikimedia.org/wiki/File:Interconti_Stanford.JPG","尖沙咀 尖東 尖东 tst 海景嘉福洲際酒店 海景嘉福洲际酒店"],
    ["ocean-terminal","Ocean Terminal",6,-3890,15532,"2012","WiNG","CC BY 3.0","https://creativecommons.org/licenses/by/3.0","https://commons.wikimedia.org/wiki/File:HK_Ocean_Terminal_Dusk_View_201205.jpg","尖沙咀 尖東 尖东 tst 海運大廈 海运大厦 Harbour City 海港城"],
    ["the-gateway","The Gateway",6,-3751,15248,"2011","WiNG","CC BY-SA 3.0","https://creativecommons.org/licenses/by-sa/3.0","https://commons.wikimedia.org/wiki/File:Harbour_City_Overview_2011.jpg","尖沙咀 尖東 尖东 tst 港威大廈 港威大厦 Harbour City 海港城"],
    ["ocean-centre","Ocean Centre",6,-3711,15415,"2020","Wpcpey","CC BY 4.0","https://creativecommons.org/licenses/by/4.0","https://commons.wikimedia.org/wiki/File:Ocean_Centre_202011.jpg","尖沙咀 尖東 尖东 tst 海洋中心 Harbour City 海港城"],
    ["langham-place","Langham Place",7,-3718,12924,"2006","Baycrest","CC BY-SA 2.5","https://creativecommons.org/licenses/by-sa/2.5","https://commons.wikimedia.org/wiki/File:Langham_Place.jpg","旺角 朗豪坊 Cordis"],
    ["grand-century-place","Grand Century Place",7,-3318,12430,"2008","Lr4087","CC BY-SA 3.0","https://creativecommons.org/licenses/by-sa/3.0","https://commons.wikimedia.org/wiki/File:NewCenturyPlace.JPG","旺角 新世紀廣場 新世纪广场 MOKO"],
    ["megabox","MegaBox",8,414,12796,"2007","Baycrest","CC BY-SA 2.5","https://creativecommons.org/licenses/by-sa/2.5","https://commons.wikimedia.org/wiki/File:Enterprise_Square_Five.jpg","九龍東 九龙东 企業廣場五期 企业广场五期 九龍灣 九龙湾 Kowloon Bay Enterprise Square Five"],
    ["manulife-financial-centre","Manulife Financial Centre",8,1978,14144,"2008","WiNG","CC BY 3.0","https://creativecommons.org/licenses/by/3.0","https://commons.wikimedia.org/wiki/File:HK_Kwun_Tong_223_View_From_Island_East.jpg","九龍東 九龙东 宏利金融中心 觀塘 观塘 Kwun Tong"],
    ["one-island-east","One Island East",9,918,16516,"2013","WiNG","CC BY 3.0","https://creativecommons.org/licenses/by/3.0","https://commons.wikimedia.org/wiki/File:One_Island_East_201302.jpg","鰂魚涌 鲗鱼涌 港島東中心 港岛东中心 Taikoo Place 太古坊"],
    ["international-commerce-centre","International Commerce Centre",10,-4560,14598,"2014","Wing1990hk","CC BY 3.0","https://creativecommons.org/licenses/by/3.0","https://commons.wikimedia.org/wiki/File:International_Commerce_Centre_201408.jpg","西九龍 西九龙 環球貿易廣場 环球贸易广场 ICC 九龍站 九龙站"],
    ["sun-hung-kai-centre","Sun Hung Kai Centre",11,-2838,17150,"2014","Exploringlife","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:Sun_Hung_Kai_Centre_at_night.JPG","灣仔 湾仔 新鴻基中心 新鸿基中心"],
    ["china-online-centre","China Online Centre",11,-2688,17270,"2014","Uran235","CC BY-SA 3.0","https://creativecommons.org/licenses/by-sa/3.0","https://commons.wikimedia.org/wiki/File:China_Online_Centre_01.jpg","灣仔 湾仔 中國網絡中心 中国网络中心"],
    ["qre-plaza","QRE Plaza",11,-3325,17741,"2008","WiNG","CC BY 3.0","https://creativecommons.org/licenses/by/3.0","https://commons.wikimedia.org/wiki/File:HK_QRE_Plaza_2008.jpg","灣仔 湾仔 皇后大道東 皇后大道东"],
    ["wu-chung-house","Wu Chung House",11,-3280,17817,"2015","Pp0912","CC BY-SA 3.0","https://creativecommons.org/licenses/by-sa/3.0","https://commons.wikimedia.org/wiki/File:Wu_Chung_House_2015.jpg","灣仔 湾仔 胡忠大廈 胡忠大厦"],
    ["great-eagle-centre-and-harbour-centre","Great Eagle Centre and Harbour Centre",11,-3014,17064,"2016","Wpcpey","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:Great_Eagle_Centre_2016.jpg","灣仔 湾仔 鷹君中心 鹰君中心 海港中心"],
    ["nina-tower","Nina Tower",12,-9414,7368,"2008","WiNG","CC BY 3.0","https://creativecommons.org/licenses/by/3.0","https://commons.wikimedia.org/wiki/File:HK_Nina_Tower_200803.jpg","荃灣 荃湾 如心廣場 如心广场 Nina Mall"],
    ["yat-tung-estate","Yat Tung Estate",1,-27592,17021,"2013","Ivo Kruusamägi","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:Yat_Tung_Estate,_Lantau_island,_Hong_Kong.jpg"],
    ["lui-seng-chun","Lui Seng Chun",0,-4062,12222,"2012","李家宇","CC BY-SA 3.0 tw","https://creativecommons.org/licenses/by-sa/3.0/tw/deed.en","https://commons.wikimedia.org/wiki/File:2012%E5%B9%B44%E6%9C%8825%E6%97%A5%E9%96%8B%E5%B9%95%E7%95%B6%E6%97%A5%E7%9A%84%E9%9B%B7%E7%94%9F%E6%98%A5.jpg"],
    ["blue-house","Blue House",0,-3125,17861,"2018","Prosperity Horizons","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:Blue_House,_Hong_Kong.jpg"],
    ["7-mallory-street","7 Mallory Street",0,-2867,17494,"2025","姒姓賢寧","CC BY 4.0","https://creativecommons.org/licenses/by/4.0","https://commons.wikimedia.org/wiki/File:Green_House_Mallory_Street_in_October_2025.jpg"],
    ["wing-lee-street","Wing Lee Street",0,-5576,16823,"2010","Alectesom","CC BY-SA 3.0","https://creativecommons.org/licenses/by-sa/3.0","https://commons.wikimedia.org/wiki/File:HK_Sheung_Wan_%E6%B0%B8%E5%88%A9%E8%A1%97_Wing_Lee_Street_01_%E5%9F%8E%E7%9A%87%E8%A1%97_Shing_Wong_Street.JPG"],
    ["oi-man-estate","Oi Man Estate",1,-2690,13554,"2016","Exploringlife","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:Oi_Man_Estate_Old_Slab_buildings.jpg"],
    ["choi-hung-estate","Choi Hung Estate",1,225,11096,"2018","Wpcpey","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:Choi_Hung_Estate_2018.jpg"],
    ["jockey-club-creative-arts-centre","Jockey Club Creative Arts Centre",2,-3978,11132,"2009","WiNG","CC BY 3.0","https://creativecommons.org/licenses/by/3.0","https://commons.wikimedia.org/wiki/File:The_Jockey_Club_Creative_Arts_Centre_2009.jpg"],
    ["chun-shing-factory-estate","Chun Shing Factory Estate",2,-8733,8199,"2009","Chong Fat","CC BY-SA 3.0","https://creativecommons.org/licenses/by-sa/3.0","https://commons.wikimedia.org/wiki/File:HK_ChunShingFactory.JPG"],
    ["hoi-tai-factory-estate","Hoi Tai Factory Estate",2,-24294,3934,"2021","Tombus20032000","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:HK_Hoi_Tai_Factory_Estate.jpg"],
    ["the-mills","The Mills",2,-9714,6657,"2018","Wpcpey","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:The_Mills_Outside_view1_201807.jpg"],
    ["the-merton","The Merton",3,-8071,16806,"2018","Wpcpey","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:The_Merton_2018.jpg"],
    ["the-cullinan","The Cullinan",3,-4502,14375,"2014","Wing1990hk","CC BY 3.0","https://creativecommons.org/licenses/by/3.0","https://commons.wikimedia.org/wiki/File:The_Cullinan_201408.jpg"],
    ["the-belchers","The Belcher's",3,-7302,16571,"2004","Baycrest","CC BY-SA 2.5","https://creativecommons.org/licenses/by-sa/2.5","https://commons.wikimedia.org/wiki/File:The_Belchers.jpg"],
    ["island-resort","Island Resort",3,4683,18657,"2010","Wing1990hk","CC BY 3.0","https://creativecommons.org/licenses/by/3.0","https://commons.wikimedia.org/wiki/File:Island_Resort_2010.jpg"],
    ["bellagio","Bellagio",3,-14748,7550,"2005","Baycrest","CC BY-SA 2.5","https://creativecommons.org/licenses/by-sa/2.5","https://commons.wikimedia.org/wiki/File:Sham_Tseng_Bellagio.JPG"],
    ["lohas-park","LOHAS Park",3,6856,15522,"2022","建園春秋","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:2022%E5%B9%B410%E6%9C%88-%E6%97%A5%E5%87%BA%E5%BA%B7%E5%9F%8E.jpg"],
    ["the-grandiose","The Grandiose",3,5855,14006,"2012","Billy Yellow","CC BY-SA 3.0","https://creativecommons.org/licenses/by-sa/3.0","https://commons.wikimedia.org/wiki/File:Tko55c_copy.jpg"],
    ["south-horizons","South Horizons",3,-5865,21243,"2010","Chong Fat","CC BY-SA 3.0","https://creativecommons.org/licenses/by-sa/3.0","https://commons.wikimedia.org/wiki/File:HK_SouthHorizons_Phase1%262.JPG"],
    ["cheung-wah-estate","Cheung Wah Estate",1,-6488,-6401,"2016","Exploringlife","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:Cheung_Wah_Estate_(deep_blue_sky).jpg"],
    ["kwai-chung-estate","Kwai Chung Estate",1,-7949,7510,"2010","WiNG","CC BY-SA 3.0","https://creativecommons.org/licenses/by-sa/3.0","https://commons.wikimedia.org/wiki/File:Kwai_Chung_Estate_Phase_3.jpg"],
    ["lai-tak-tsuen","Lai Tak Tsuen",1,-1028,17390,"2012","Billy Yellow","CC BY-SA 3.0","https://creativecommons.org/licenses/by-sa/3.0","https://commons.wikimedia.org/wiki/File:LTT2.jpg"],
    ["lek-yuen-estate","Lek Yuen Estate",1,-1274,5553,"2016","Wpcpey","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:Lek_Yuen_Estate_Overview_2016.jpg"],
    ["lok-wah-estate","Lok Wah Estate",1,1570,12561,"2014","Wing1990hk","CC BY 3.0","https://creativecommons.org/licenses/by/3.0","https://commons.wikimedia.org/wiki/File:Lok_Wah_South_Estate_201405.jpg"],
    ["lung-hang-estate","Lung Hang Estate",1,-2803,7617,"2017","Wpcpey","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:Lung_Hang_Estate_2017.jpg"],
    ["ping-shek-estate","Ping Shek Estate",1,483,11280,"2007","Chong Fat","Public domain","","https://commons.wikimedia.org/wiki/File:HK_PingShekEstate.jpg"],
    ["sau-mau-ping-estate","Sau Mau Ping Estate",1,2949,13177,"2007","Baycrest","CC BY-SA 2.5","https://creativecommons.org/licenses/by-sa/2.5","https://commons.wikimedia.org/wiki/File:Sau_Mau_Ping_Estate_Overview.jpg"],
    ["shek-kip-mei-estate","Shek Kip Mei Estate",1,-3851,11484,"2012","Qwer132477","CC BY-SA 3.0","https://creativecommons.org/licenses/by-sa/3.0","https://commons.wikimedia.org/wiki/File:Shek_Kip_Mei_Estate_2012_part1.JPG"],
    ["sun-chui-estate","Sun Chui Estate",1,-2447,7076,"2018","Wpcpey","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:Sun_Chui_Estate_201802.jpg"],
    ["tai-yuen-estate","Tai Yuen Estate",1,-3764,-2082,"2015","Exploringlife","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:Tai_Yuen_Estate_(sky-blue_version).JPG"],
    ["tin-shui-estate","Tin Shui Estate",1,-21273,-2342,"2008","Wing1990hk","CC BY 3.0","https://creativecommons.org/licenses/by/3.0","https://commons.wikimedia.org/wiki/File:Tin_Shui_(I)_Estate_2008.jpg"],
    ["tin-yiu-estate","Tin Yiu Estate",1,-20698,-1629,"2020","建園春秋","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:2020%E5%B9%B411%E6%9C%88%E7%9A%84%E5%A4%A9%E8%80%80%EF%BC%88%E4%B8%80%EF%BC%89%E9%82%A8.jpg"],
    ["wah-fu-estate","Wah Fu Estate",1,-7212,20242,"2021","Wpcpey","CC BY 4.0","https://creativecommons.org/licenses/by/4.0","https://commons.wikimedia.org/wiki/File:Wah_Fu_Estate_Aerial_view_2021.jpg"],
    ["wo-che-estate","Wo Che Estate",1,-885,5164,"2016","Wpcpey","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:Wo_Che_Estate_2016.jpg"],
    ["ching-ho-estate","Ching Ho Estate",1,-8103,-6413,"2008","WiNG","CC BY-SA 3.0","https://creativecommons.org/licenses/by-sa/3.0","https://commons.wikimedia.org/wiki/File:Ching_Ho_Estate.jpg"],
    ["hung-hom-estate","Hung Hom Estate",1,-1601,14156,"2015","Exploringlife","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:Hung_Hom_Estate_(full_view_and_better_contrast).jpg"],
    ["kwai-shing-east-estate","Kwai Shing East Estate",1,-8006,7823,"2016","Exploringlife","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:Kwai_Shing_East_Estate_(deep_blue_sky).JPG"],
    ["kwong-fuk-estate","Kwong Fuk Estate",1,-3076,-1498,"2009","WiNG","CC BY-SA 3.0","https://creativecommons.org/licenses/by-sa/3.0","https://commons.wikimedia.org/wiki/File:Kwong_Fuk_Estate_2009.jpg"],
    ["lei-cheng-uk-estate","Lei Cheng Uk Estate",1,-4634,10675,"2008","Thomasman","CC BY-SA 3.0","https://creativecommons.org/licenses/by-sa/3.0","https://commons.wikimedia.org/wiki/File:Lei_Cheng_Uk_Estate-Hau_Lim_House_and_Hau_Chi_House.JPG"],
    ["shek-yam-estate","Shek Yam Estate",1,-6699,6984,"2023","姒姓賢寧","CC BY 4.0","https://creativecommons.org/licenses/by/4.0","https://commons.wikimedia.org/wiki/File:Shek_Yam_Estate_in_November_2023.jpg"],
    ["tai-hang-tung-estate","Tai Hang Tung Estate",1,-3367,11351,"2016","Exploringlife","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:Tai_Hang_Tung_Estate_(full_view).jpg"],
    ["chun-yeung-estate","Chun Yeung Estate",1,-1590,3965,"2020","Wpcpey","CC BY 4.0","https://creativecommons.org/licenses/by/4.0","https://commons.wikimedia.org/wiki/File:Chun_Yeung_Estate_202006.jpg"],
    ["hing-wah-estate","Hing Wah Estate",1,3245,19146,"2012","Gaoenglaisee","CC BY-SA 3.0","https://creativecommons.org/licenses/by-sa/3.0","https://commons.wikimedia.org/wiki/File:HK_Chai_Wan_Hing_Wah_(I)_Estate_02_facades_n_street_lamp_Sept-2012.JPG"],
    ["jat-min-chuen","Jat Min Chuen",1,-1425,6510,"2007","WiNG","CC BY-SA 3.0","https://creativecommons.org/licenses/by-sa/3.0","https://commons.wikimedia.org/wiki/File:HKJinMinChuen_20070831.jpg"],
    ["kwong-yuen-estate","Kwong Yuen Estate",1,1124,5991,"2008","WiNG","CC BY 3.0","https://creativecommons.org/licenses/by/3.0","https://commons.wikimedia.org/wiki/File:HK_Kwong_Yuen_Estate_View.jpg"],
    ["sha-kok-estate","Sha Kok Estate",1,-1065,6292,"2021","Qwer132477","CC BY-SA 4.0","https://creativecommons.org/licenses/by-sa/4.0","https://commons.wikimedia.org/wiki/File:Sha_Kok_Estate_2021_07_part2.jpg"]];
  const types=['Tong lau','Public housing','Industrial','Residential towers','CBD commercial',
    'Causeway Bay · Commercial',
    'Tsim Sha Tsui · Commercial',
    'Mong Kok · Commercial',
    'Kowloon East · Commercial',
    'Quarry Bay · Commercial',
    'West Kowloon · Commercial',
    'Wan Chai · Commercial',
    'Tsuen Wan · Commercial',
    'Yau Ma Tei · Commercial',
    'Sham Shui Po · Commercial',
    'Sheung Wan · Commercial',
    'North Point · Commercial',
    'Tai Koo · Commercial',
    'Shau Kei Wan · Commercial',
    'Sai Wan Ho · Commercial',
    'Chai Wan · Commercial',
    'Siu Sai Wan · Commercial',
    'Aberdeen · Commercial',
    'Ap Lei Chau · Commercial',
    'Wong Chuk Hang · Commercial'];
  const photos=new Map();
  // Survey edge (viewer left to right), vertical range and visible source
  // quadrilateral (top-left clockwise, pixels in the 500px Commons image).
  // These are partial, approximate registrations. Leave unseen sides alone.
  // Follow the southern arc of the surveyed drum. Projected horizontal
  // positions preserve the tighter spacing of the fins at the silhouette.
  function hopewellFront(){
    const arc=[[-19.4,10.5],[-17.2,13.6],[-14.5,16.3],[-11.4,18.5],[-7.9,20.1],
      [-4.3,21.1],[-.5,21.4],[3.3,21.1],[7,20.1],[10.4,18.5],[13.5,16.3],[16.2,13.6],[18.4,10.5]];
    return arc.slice(1).map(([X,Z],i)=>{
      const [x,z]=arc[i];
      return [-3389+x,17777+z,-3389+X,17777+Z,55,199,
        [253+x*6.2,213-z*1.9,253+X*6.2,213-Z*1.9,253+X*6.5,803,253+x*6.5,803]];
    });
  }
  const walls={
    'western-market':{bearing:333,zoom:272,look:11,edges:[
      [-5595,16397,-5570,16404,0.25,17.4,[75,60,453,6,490,349,72,308]]]},
    'woo-cheong':{bearing:191,zoom:225,look:9,card:[248,239,418],edges:[
      [-3393,17595,-3399,17594,0.25,16.8,[65,148,151,137,152,386,60,386]],
      [-3399,17594,-3404,17593,0.25,16.7,[151,137,236,125,236,386,152,386]],
      [-3404,17593,-3408,17592,0.25,16.4,[236,125,324,110,327,386,236,386]],
      [-3408,17592,-3413,17590,0.25,16.5,[324,110,434,94,443,386,327,386]]]},
    'sunbeam-theatre':{bearing:344,zoom:230,look:9,group:"sunbeam",edges:[
      [-499,15949,-441,15936,0.6,15,[14,153,372,6,376,310,12,282]]]},
    'coronet-court':{bearing:348,zoom:288,look:7,group:"coronet",edges:[
      [-833.6,16023,-810,16018,2.1,12,[10,49,493,1,496,289,10,248]]]},
    'southorn-centre':{bearing:185,zoom:464,look:3.6,edges:[
      [-3260,17480,-3273,17479,0.4,7,[21,32,499,2,497,358,4,372]]]},
    'shing-fat':{bearing:84,zoom:618,look:5.3,edges:[
      [-3254,17644,-3253,17649,1.35,7.1,[1,10,261,9,260,334,1,334]],
      [-3253,17649,-3253,17654,1.35,7.1,[261,9,499,9,499,334,260,334]]]},
    'sunbeam-marquee':{bearing:257,zoom:525,look:8,group:"sunbeam",card:[383,180,230],edges:[
      [-441,15936,-445.4,15917,0.6,15,[353,70,453,159,460,298,358,311]]]},
    'coronet-entrance':{bearing:257,zoom:553,look:4.7,group:"coronet",card:[216,147,390],edges:[
      [-811.4,16012,-813.7,16002,1.3,7.2,[42,1,375,92,389,370,11,370]]]},
    'coronet-shops':{bearing:257,zoom:555,look:4.7,group:"coronet",edges:[
      [-813.7,16002,-815.9,15992,1.3,7.2,[1,15,499,1,499,337,1,322]]]},
    'chung-kee':{bearing:79,zoom:585,look:4.5,card:[355,195,313],edges:[
      [-795,15980,-793,15990,0.35,7.8,[234,110,491,25,496,345,232,295]]]},
    'java-road-market':{bearing:348,zoom:355,look:7,card:[298,222,358],edges:[
      [-510,15828.2,-470,15819.2,0.6,14.6,[112,197,499,15,498,351,106,362]]]},
    'jackpot-restaurant':{bearing:18,zoom:566,look:4.7,card:[261,420,481],edges:[
      [-5347,16520,-5338,16523,0.7,12.4,[103,33,402,68,491,628,6,640]]]},
    'shing-lung-hong':{bearing:7,zoom:714,look:3.5,card:[221,290,408],edges:[
      [-5633,16446,-5626,16447,0.3,5.9,[6,184,397,27,401,630,9,514]]]},
    'fung-lok':{bearing:8,zoom:511,look:7,card:[225,188,350],edges:[
      [-5669,16457,-5657,16452,0.25,14,[231,26,351,175,362,337,235,355]],
      [-5678,16449,-5669,16457,0.25,14,[153,9,231,26,235,355,105,356]]]},
    'joint-publishing':{bearing:354,zoom:622,look:4.3,edges:[
      [-3163,17547,-3155,17546.2,1.1,5.9,[4,6,491,3,499,374,3,374]]]},
    'flk-tower':{bearing:354,zoom:810,look:5.1,group:"flk",edges:[
      [-3122,17543,-3117.5,17542.5,2.5,7,[6,95,282,1,499,337,5,354]]]},
    'new-bowling':{bearing:354,zoom:810,look:5.1,group:"flk",card:[255,212,476],edges:[
      [-3117.5,17542.5,-3113,17542,2.5,7,[69,1,494,143,497,601,47,665]]]},
    'sun-kwong':{bearing:185,zoom:498,look:4.7,card:[165,179,304],edges:[
      [-3705,17444.7,-3717,17444.3,1,8.2,[48,78,233,149,231,345,18,357]]]},
    'cityplaza':{bearing:0,zoom:209,look:8,group:"cityplaza",edges:[
      [1306,16574,1347,16574,2,17.3,[11,130,483,2,498,350,3,301]]]},
    'cityplaza-one':{bearing:90,zoom:76,look:54,group:"cityplaza",card:[250,237,428],edges:[
      [1364,16523,1364,16594,24,80.8,[70,85,429,65,462,371,42,359]]]},
    'kornhill-south':{bearing:180,zoom:261,look:9,card:[252,162,381],edges:[
      [1182,16693,1157,16693,0.75,17.5,[71,3,414,34,440,266,64,282]]]},
    'dragon-ball-bakery':{bearing:96,zoom:530,look:6,edges:[
      [2638,17274,2637,17283,2.6,8.1,[11,24,498,20,498,347,6,349]]]},
    'lime-gala':{bearing:120,zoom:282,look:6,group:"lime",edges:[
      [2498,17464,2486,17485,0.8,11,[129,2,443,93,487,347,87,374]]]},
    'lime-gala-entrance':{bearing:208,zoom:272,look:8,group:"lime",edges:[
      [2537,17484.6,2514,17472,2.1,13,[52,9,451,9,449,291,55,296]]]},
    'ka-fook':{bearing:63,zoom:689,look:6,group:"ka-fook",card:[249,177,423],edges:[
      [2267,17333,2270,17339,2.5,8.25,[72,57,452,6,490,652,6,658]]]},
    'bea-skw':{bearing:63,zoom:558,look:6,group:"ka-fook",edges:[
      [2263,17325,2267,17333,2.5,8.2,[45,117,410,4,476,368,26,310]]]},
    'east-pavilion':{bearing:93,zoom:619,look:4,group:"pavilion",edges:[
      [768,16676,767.5,16684,0.5,5.6,[4,88,493,7,487,372,2,318]]]},
    'tai-ping-market':{bearing:93,zoom:703,look:4,group:"pavilion",card:[238,214,426],edges:[
      [767.5,16684,767,16691,0.5,7,[16,17,499,51,495,661,8,655]]]},
    'shing-kee-wonton':{bearing:14,zoom:827,look:3.4,card:[201,153,365],edges:[
      [2639,17412,2643,17413,0.75,5.2,[42,17,395,76,395,374,23,374]]]},
    'galaxy-plaza':{bearing:101,zoom:871,look:2.7,card:[248,105,331],edges:[
      [2584.7,17466.9,2583.9,17471,1.1,3.5,[112,13,391,21,371,175,123,171]]]},
    'oxford-house':{bearing:90,zoom:74,look:103,card:[253,257,309],edges:[
      [919,16374,919,16414,21,169.9,[208,70,307,77,380,403,138,410]]]},
    'two-taikoo-place':{bearing:237,zoom:98,look:114,card:[261,394,410],edges:[
      [824,16442,766,16441,26,190,[280,146,382,249,430,593,222,586]],
      [832,16448,824,16442,26,190,[251,145,280,146,222,586,188,607]],
      [832,16474,832,16448,26,190,[205,198,251,145,188,607,97,670]]]},
    'quarry-bay-market':{bearing:231,zoom:352,look:6,card:[325,530,293],edges:[
      [764,16779,748,16759,0.55,10,[169,535,418,487,455,653,170,665]]]},
    'kornhill-north':{bearing:339,zoom:271,look:11,card:[251,359,323],edges:[
      [1240,16657,1260,16657,0.75,21,[108,331,205,285,205,514,102,510]],
      [1260,16657,1267,16657,0.75,21,[207,284,250,280,250,517,204,510]],
      [1267,16657,1267,16648,0.75,21,[251,280,335,305,341,517,251,517]]]},
    'westlands-shops':{bearing:89,zoom:615,look:4.4,group:"westlands",edges:[
      [843.7,16591,844.1,16611,0.85,7.7,[4,126,491,134,496,288,6,327]]]},
    'qdama':{bearing:89,zoom:581,look:4.7,group:"westlands",card:[404,259,190],edges:[
      [844.7,16624,845,16635,0.75,7.1,[330,213,495,197,499,319,340,317]]]},
    'kornhill-dining':{bearing:196,zoom:235,look:9,card:[151,182,293],edges:[
      [1311,16692,1276,16692.2,1.1,15,[6,35,274,106,284,303,6,313]]]},
    'tai-on':{bearing:29,zoom:123,look:47,group:"tai-on",card:[206,325,385],edges:[
      [1754,16858,1808,16932,7,81,[95,211,302,2,307,442,59,424]],
      [1796,16916,1808,16932,1,7,[240,439,306,443,306,494,239,483]]]},
    'tai-on-bank':{bearing:54,zoom:472,look:6,group:"tai-on",edges:[
      [1772,16882.9,1779,16892.6,2,7,[4,2,497,25,497,342,5,369]]]},
    'swh-market':{bearing:144,zoom:229,look:9,group:"swh-civic",edges:[
      [1865,16923.5,1844,16938.5,0.6,16,[10,5,485,42,499,295,5,306]]]},
    'swh-civic':{bearing:57,zoom:271,look:6,group:"swh-civic",edges:[
      [1830,16975,1845,16998,0.4,11,[4,9,497,26,497,333,3,345]]]},
    'new-jade':{bearing:328,zoom:405,look:10,edges:[
      [3346.8,19011,3358.8,19004,5,15,[52,22,498,9,497,373,56,373]]]},
    'youth-square':{bearing:222,zoom:123,look:44,edges:[
      [3361,19061,3359,19054,7,76,[95,68,118,37,62,323,30,327]],
      [3359,19054,3350,19046,7,76,[118,37,165,13,135,321,62,323]],
      [3350,19046,3338,19043,7,76,[165,13,227,23,229,334,135,321]],
      [3338,19043,3268,19036,7,76,[227,23,452,143,498,297,229,334]]]},
    'chai-wan-market':{bearing:138,zoom:212,look:11,edges:[
      [3651,19010.8,3632,19025,0.5,21.7,[140,170,371,5,387,523,142,529]]]},
    'greenwood-laundry':{bearing:337,zoom:527,look:4,edges:[
      [3149,18669.8,3157,18666.4,0.4,7,[56,19,281,117,280,254,55,331]]]},
    'qdama-chai-wan':{bearing:322,zoom:441,look:5,edges:[
      [3648,18967.5,3660,18958,0.6,7,[27,17,475,16,473,322,30,318]]]},
    'winner-centre':{bearing:322,zoom:145,look:10,card:[312,388,300],edges:[
      [3505,19027,3550,18992.5,2,15,[234,364,424,369,425,445,233,439]]]},
    'hong-man':{bearing:99,zoom:157,look:14,edges:[
      [3103,18844,3108,18897,13.7,44,[78,1,404,2,431,231,55,243]],
      [3102.7,18839,3101.8,18859,1,13.6,[55,243,219,238,222,311,57,316]],
      [3101.8,18859,3096.8,18872,1,13.6,[219,238,353,234,357,310,222,311]],
      [3096.8,18872,3091.8,18879,1,13.6,[353,234,431,231,441,309,357,310]]]},
    'sunrise-industrial':{bearing:140,zoom:560,look:5,group:"sunrise",edges:[
      [3172,18704,3165,18710,0.4,7,[176,54,490,31,489,373,175,373]]]},
    'hong-man-garage':{bearing:140,zoom:352,look:5,group:"sunrise",edges:[
      [3164,18710.8,3150,18722.5,0.4,8,[10,67,487,37,490,297,13,281]]]},
    'island-resort-mall':{bearing:39,zoom:320,look:16,group:"island-resort",edges:[
      [4729,18731.5,4733,18734.2,12,27,[20,100,105,74,96,297,1,296]],
      [4733,18734.2,4747,18746,12,27,[105,74,335,3,345,303,96,297]]]},
    'island-resort-entry':{bearing:39,zoom:346,look:7,group:"island-resort",edges:[
      [4733,18734,4745,18744,1,12,[33,1,434,148,468,328,2,365]]]},
    'siu-sai-wan-plaza':{bearing:236,zoom:245,look:10,group:"sswp",edges:[
      [4590,19091,4573,19066,0.4,20,[34,42,402,49,450,330,2,330]]]},
    'ssw-plaza-slats':{bearing:245,zoom:252,look:10,group:"sswp",edges:[
      [4565.2,19062,4556.2,19043,0.4,20,[113,111,418,1,484,607,112,614]]]},
    'ssw-plaza-entry':{bearing:236,zoom:307,look:7,group:"sswp",edges:[
      [4603,19116,4596,19100,0.4,14,[49,14,311,21,315,353,22,352]],
      [4596.2,19100,4592,19094,0.4,14,[311,21,404,23,421,354,315,353]]]},
    'ssw-dispensary':{bearing:46,zoom:514,look:4,group:"ssw-shops",edges:[
      [4513,18875.6,4520,18882.8,0.4,5.6,[61,1,445,20,430,315,78,333]]]},
    'superman-siu-mei':{bearing:46,zoom:504,look:4,group:"ssw-shops",edges:[
      [4521,18884,4529,18892,0.4,5.6,[7,1,399,99,422,270,11,375]]]},
    'tai-hing-ssw':{bearing:49,zoom:461,look:4,group:"ssw-shops",edges:[
      [4530,18893.3,4540,18905,0.4,5.6,[56,142,479,117,480,305,56,314]]]},
    'wing-shing':{bearing:11,zoom:595,look:4.5,group:"kong-kai",edges:[
      [-5056,20558.3,-5047,20560,0.7,6.8,[2,1,322,17,297,266,1,317]]]},
    'kong-kai':{bearing:11,zoom:735,look:4,group:"kong-kai",edges:[
      [-5046.8,20560,-5042.1,20560.9,0.6,6.8,[43,72,442,0,429,560,15,662]]]},
    'aberdeen-market':{bearing:266,zoom:392,look:11,edges:[
      [-5134.8,20598,-5136.8,20566,1,29,[37,300,197,151,198,498,34,467]]]},
    'aberdeen-towngas':{bearing:357,zoom:518,look:4,group:"abcentre",edges:[
      [-5150,20708.2,-5139,20707.6,0.6,6.5,[87,9,279,104,278,265,73,374]]]},
    'aberdeen-hang-seng':{bearing:87,zoom:475,look:6,group:"abcentre",card:[260,290,347],edges:[
      [-5247,20648,-5245,20682,1,9,[112,252,357,201,436,357,108,371]]]},
    'bridal-tea-house':{bearing:251,zoom:487,look:14,card:[248,298,395],edges:[
      [-5073.8,21214,-5080.8,21193,1,25,[60,224,286,18,382,598,9,631]]]},
    'h-bonaire':{bearing:314,zoom:229,look:54,edges:[
      [-5041,21155.4,-5029,21155.4,13,102,[210,6,290,106,333,479,203,396]]]},
    'alc-market':{bearing:160,zoom:152,look:21,group:"alc-complex",edges:[
      [-5045,21090.7,-5088,21106.7,7,35,[139,33,426,156,465,270,144,271]]]},
    'alc-library':{bearing:69,zoom:430,look:5,group:"alc-complex",edges:[
      [-5090,21124,-5085,21138,0.4,8,[25,96,365,46,381,292,8,334]]]},
    'marina-square-west':{bearing:282,zoom:413,look:8,edges:[
      [-5910,21220,-5899,21167,1,27,[13,27,449,26,499,291,1,294]]]},
    'hoixe-alc':{bearing:2,zoom:607,look:4,group:"lei-chak",edges:[
      [-5609,21118.4,-5601,21118.7,0.6,5.4,[3,2,498,1,498,372,1,372]]]},
    'lei-chak-stationery':{bearing:0,zoom:555,look:4,group:"lei-chak",edges:[
      [-5573,21100.2,-5563,21100.2,0.5,5.5,[41,124,253,105,252,228,40,215]]]},
    'lei-moon-shops':{bearing:89,zoom:292,look:5,edges:[
      [-5402.8,21124,-5403.1,21150,0.6,7,[50,90,466,108,457,214,47,225]]]},
    'shun-fat-alc':{bearing:180,zoom:825,look:4,group:"alc-shops",edges:[
      [-5472,21108.8,-5480,21108.8,0.5,6,[337,116,499,108,499,235,337,236]]]},
    'fairwood-alc':{bearing:1,zoom:990,look:4,group:"alc-shops",edges:[
      [-5479,21142.6,-5471,21142.8,0.5,6,[2,67,498,6,498,338,1,295]]]},
    'axa-southside':{bearing:342,zoom:148,look:33,group:"axa",edges:[
      [-3972,20745.3,-3948,20737.3,15,113,[230,19,286,6,345,288,94,286]],
      [-3972,20745.3,-3948,20737.3,1,15,[94,286,345,288,360,374,57,367]]]},
    'axa-entrance':{bearing:165,zoom:520,look:5,group:"axa",edges:[
      [-3963,20700.3,-3976,20703.9,1,9,[58,27,477,25,485,366,61,374]]]},
    'south-island-place':{bearing:4,zoom:390,look:7,group:"sip",edges:[
      [-4363,20718.3,-4315,20721.3,0.6,15,[9,162,451,7,495,314,4,291]]]},
    'south-island-sign':{bearing:183,zoom:408,look:6,group:"sip",edges:[
      [-4340,20679.3,-4356,20678.6,0.5,8,[60,130,449,85,474,349,55,360]]]},
    'nam-long-shan':{bearing:180,zoom:404,look:5,edges:[
      [-3919,20777.7,-3934,20777.7,0.6,9,[73,35,353,38,317,359,127,357]]]},
    'l-hotel-south':{bearing:334,zoom:259,look:10,edges:[
      [-3753,20556.2,-3735,20547.2,2,19,[267,68,431,138,458,315,273,279]]]},
    'hysan-place':{bearing:174,zoom:226,look:9,group:"hysan",card:[310,196,348],edges:[
      [-2147,17189.6,-2176,17190.87,0.2,16,[65,89,448,81,499,329,16,330]]]},
    'hysan-place-corner':{bearing:128,zoom:283,look:7,group:"hysan",card:[374,174,240],edges:[
      [-2176,17190.87,-2179,17191,0.35,15,[218,68,261,33,264,304,214,290]],
      [-2179,17191,-2181,17194,0.35,15,[262,33,307,25,312,310,264,304]],
      [-2181,17194,-2177,17205,0.35,15,[309,26,388,59,400,291,314,310]],
      [-2173,17206,-2169,17219,1,15,[393,100,464,115,466,263,402,283]]]},
    'hysan-place-kai-chiu':{bearing:338,zoom:492,look:6,group:"hysan",card:[317,221,300],edges:[
      [-2102,17230,-2090,17225.5,0.3,16,[25,8,325,33,284,319,21,310]],
      [-2090,17225.5,-2086,17224,0.3,16,[334,141,410,104,460,314,304,313]]]},
    'hysan-place-apple':{bearing:358,zoom:435,look:6,group:"hysan",card:[318,176,295],edges:[
      [-2157,17253,-2128,17241,0.3,13,[269,39,441,150,456,282,263,304]],
      [-2166,17231,-2157,17253,0.3,13,[53,120,246,28,237,311,57,314]]]},
    // LandsD 3698415658T20120223. Preserve the recessed gardens at
    // 87.8–99.8 m (north) and 142.9–154.9 m (south) and inset roof.
    'hysan-place-tower':{bearing:198,zoom:34,look:126,group:"hysan",card:[239,175,192],edges:[
      [-2111,17188,-2171,17191,72,87.8,[128.02,419.63,273.05,404.89,272.0,461.0,125.0,475.0]],
      [-2111,17188,-2171,17191,99.8,196.1,[146.74,77.02,279.56,58.25,273.83,363.29,130.27,378.57]],
      [-2113,17190.1,-2168.9,17192.9,196.1,204.1,[148.0,54.0,280.0,35.0,279.56,58.25,146.74,77.02]],
      [-2085,17217,-2103,17191,42,87.8,[278.55,178.47,338.39,278.33,339.0,328.0,277.0,242.0]],
      [-2085,17217,-2094.9,17202.8,87.8,99.8,[278.94,162.62,315.77,226.7,315.76,240.56,278.55,178.47]],
      [-2085,17217,-2103,17191,99.8,196.1,[281.78,45.93,337.09,171.37,338.24,265.77,278.94,162.62]],
      [-2087.7,17216.6,-2104,17193,196.1,204.1,[282.0,37.0,337.0,164.0,337.09,171.37,281.78,45.93]]]},
    'hysan-place-south':{bearing:19,zoom:35,look:123,group:"hysan",card:[194,154,188],edges:[
      [-2141,17234,-2089,17222,94,142.9,[191.0,142.13,265.64,196.07,267.0,271.0,191.0,232.0]],
      [-2141,17234,-2089,17222,154.9,196.1,[191.0,48.68,264.21,117.55,265.31,178.09,191.0,120.67]],
      [-2140,17231.7,-2091,17220.4,196.1,204.1,[191.0,35.0,264.0,106.0,264.21,117.55,191.0,48.68]],
      [-2150,17219,-2141,17234,94,142.9,[159.62,132.62,183.95,132.01,182.0,231.0,156.36,213.0]],
      [-2150,17219,-2141,17234,154.9,196.1,[162.72,56.17,185.75,40.53,184.38,110.04,160.36,114.45]],
      [-2148.9,17216.9,-2140,17231.7,196.1,204.1,[163.15,45.54,186.0,28.0,185.75,40.53,162.72,56.17]],
      [-2170,17221,-2150,17219,94,142.9,[138.79,133.14,159.62,132.62,156.36,213.0,135.0,198.0]],
      [-2170,17221,-2150,17219,154.9,196.1,[142.48,69.92,162.72,56.17,160.36,114.45,139.66,118.26]],
      [-2168.1,17218.8,-2148.9,17216.9,196.1,204.1,[143.0,61.0,163.15,45.54,162.72,56.17,142.48,69.92]]]},
    'hysan-place-steps':{bearing:6,zoom:135,look:39,group:"hysan",card:[257,294,367],edges:[
      [-2141,17234,-2089,17222,42,94,[300,182,454,272,440,339,299,261]],
      [-2150,17219,-2141,17234,42,94,[240,232,299,182,297,258,236,297]],
      [-2157,17253,-2128,17241,13,42,[258,265,389,345,421,572,281,517]],
      [-2166,17231,-2157,17253,13,42,[137,373,257,266,281,517,91,622]]]},
    'hysan-place-escalators':{bearing:177,zoom:391,look:7,group:"hysan",card:[145,161,272],edges:[
      [-2119,17188.39,-2129,17188.82,0.2,11,[30,58,321,57,321,310,19,322]]]},
    'hysan-place-west':{bearing:109,zoom:88,look:79,group:"hysan",card:[315,243,218],edges:[
      [-2171,17191,-2170,17221,42,87.8,[264.49,165.17,355.08,180.94,391.0,302.0,263.0,282.0]],
      [-2170.5,17206.5,-2170,17221,87.8,99.8,[308.35,152.9,348.89,160.08,355.08,180.94,311.45,173.35]],
      [-2171,17191,-2170,17221,99.8,196.1,[265.94,50.82,319.51,61.08,348.89,160.08,264.74,145.18]],
      [-2168.9,17192.9,-2168.1,17218.8,196.1,204.1,[266.0,46.0,318.0,56.0,319.51,61.08,265.94,50.82]],
      [-2181,17194,-2177,17205,15,42.15,[266,287,333,300,309,349,263,374]],
      [-2173,17206,-2169,17219,15,42.15,[333,300,390,307,423,396,308,349]]]},
    'hysan-place-podium':{bearing:176,zoom:219,look:28,group:"hysan",card:[242,196,468],edges:[
      [-2110,17188,-2179,17191,16,42.1,[98,129,289,53,320,165,2,251]],
      [-2111,17188,-2171,17191,42.1,72,[162,42,266,3,286,54,101,124]]]},
    'hysan-place-shops':{bearing:177,zoom:254,look:9,group:"hysan",card:[242,190,378],edges:[
      [-2110,17188,-2119,17188.39,0.2,16,[76,117,162,119,143,331,11,332]],
      [-2119,17188.39,-2129,17188.82,11,16,[162,119,236,122,236,184,157,184]],
      [-2129,17188.82,-2147,17189.6,0.2,16,[236,122,369,119,411,319,239,324]]]},
    'mido-cafe':{bearing:303,zoom:298,look:7,group:"mido",card:[220,300,320],edges:[
      [-3526,13842,-3519,13840,0.15,15.7,[100,211,244,62,244,510,100,487]],
      [-3519,13840,-3520,13836,4.2,15.7,[245,62,375,103,399,372,245,375]]]},
    'mido-cafe-door':{bearing:256,zoom:690,look:3,group:"mido",card:[266,252,393],edges:[
      [-3519,13840,-3520,13836,0.1,4.2,[125,175,429,177,424,503,114,511]]]},
    'yau-ma-tei-theatre':{bearing:350,zoom:650,look:5,card:[194,179,332],edges:[
      [-3641,13622,-3623,13619,0.1,10.9,[65,118,197,92,196,281,60,283]],
      [-3623,13619,-3631,13575,0.1,10.9,[200,103,475,196,475,251,199,283]]]},
    'fuk-wo':{bearing:258,zoom:705,look:4,card:[213,264,425],edges:[
      [-3667,13613,-3670,13600,0.1,7.97,[21,125,467,140,490,351,4,362]]]},
    'yau-ma-tei-market':{bearing:193,zoom:242,look:6,card:[277,181,412],edges:[
      [-3598,14008,-3625,14001,0.2,11.85,[123,29,465,148,479,297,107,325]]]},
    'broadway-cinematheque':{bearing:77,zoom:267,look:7,card:[186,186,322],edges:[
      [-3672,13765,-3663,13821,0.2,16.35,[90,11,324,191,330,239,45,276]]]},
    'wing-on-kowloon':{bearing:265,zoom:193,look:17,card:[235,468,428],edges:[
      [-3418,14182,-3424,14123,0.4,40.4,[107,59,420,198,492,597,76,629]],
      [-3457,14175,-3420,14184,0.4,40.35,[14,371,106,61,75,626,1,597]]]},
    'sino-centre':{bearing:80,zoom:156,look:31,group:"sino",card:[244,370,470],edges:[
      [-3535,13180,-3531,13202,14.9,62.05,[154,81,379,38,492,454,42,485]],
      [-3536,13175,-3533.5,13188.33,1.3,14.88,[4,481,166,475,135,663,1,664]],
      [-3531.6,13198.47,-3530,13207,1.3,14.88,[373,464,498,455,499,664,383,665]],
      [-3533.5,13188.33,-3531.6,13198.47,8.9,14.88,[166,475,373,464,380,570,150,578]]]},
    'sino-centre-entrance':{bearing:79,zoom:414,look:6,group:"sino",card:[239,121,446],edges:[
      [-3533.5,13188.33,-3531.6,13198.47,1.3,8.9,[17,5,491,34,490,269,19,284]]]},
    'mong-kok-computer-centre':{bearing:170,zoom:660,look:4,card:[247,120,385],edges:[
      [-3432,12913.5,-3444,12915.5,0.2,8,[5,42,484,0,489,344,3,351]]]},
    'sincere-house':{bearing:349,zoom:228,look:32,card:[230,292,428],edges:[
      [-3493,12790,-3454,12783,20.5,52.36,[34,148,303,215,301,428,34,370]],
      [-3473,12786.41,-3454,12783,0.4,20.5,[174,399,301,428,299,674,175,612]],
      [-3454,12783,-3461,12747,11,52.36,[304,216,408,114,434,321,300,586]]]},
    'san-hang-lam':{bearing:259,zoom:820,look:5.8,card:[238,93,462],edges:[
      [-3682,13486,-3683,13481,3.8,8.12,[12,5,482,4,490,342,7,351]]]},
    'ho-king':{bearing:42,zoom:324,look:9,card:[312,559,375],edges:[
      [-3356,13184,-3350,13217,10,71.8,[181,223,295,36,320,496,114,559]],
      [-3364,13185,-3357,13222,0.3,9.9,[71,590,248,512,250,742,48,729]],
      [-3357,13222,-3351,13226,0.3,9.9,[248,512,401,494,443,735,250,741]],
      [-3350,13217,-3344,13216,10,71.8,[295,36,321,57,395,494,320,496]]]},
    'pioneer-centre':{bearing:72,zoom:135,look:37,card:[270,352,426],edges:[
      [-3677,12448,-3666,12504,15.3,71.2,[176,151,375,204,404,454,159,450]],
      [-3677,12448,-3663,12521,3.8,15.3,[151,445,399,452,417,553,147,563]],
      [-3647,12418,-3677,12448,15.3,71.2,[128,177,175,150,158,443,74,439]]]},
    'wai-fung-plaza':{bearing:126,zoom:155,look:28,card:[258,519,459],edges:[
      [-3562,12836,-3601,12844,0.25,14.25,[79,539,274,466,277,627,53,655]],
      [-3601,12844,-3596,12867,3.8,14.25,[274,466,447,489,477,651,277,627]],
      [-3562,12836,-3601,12844,14.3,57.65,[112,202,255,22,265,421,72,541]],
      [-3601,12844,-3598,12856,14.3,57.65,[255,22,310,75,363,456,265,421]]]},
    'fa-yuen-market':{bearing:313,zoom:224,look:13,card:[275,455,410],edges:[
      [-3505,12693,-3478,12687,15.6,55.05,[98,247,245,23,229,454,56,414]],
      [-3474,12679,-3478,12657,15.6,55.05,[246,23,378,136,443,504,229,454]],
      [-3511,12698,-3472,12690,0.3,15.5,[45,425,229,454,216,731,18,720]],
      [-3472,12690,-3480,12648,0.3,15.5,[229,454,450,520,482,748,216,731]]]},
    'grand-plaza':{bearing:261,zoom:230,look:13,card:[221,510,446],edges:[
      [-3599,13012,-3611,12948,3.8,14.5,[119,412,443,547,465,639,104,652]],
      [-3601,13003,-3610,12955,14.5,56.9,[172,30,395,224,439,548,121,414]],
      [-3644,13021,-3599,13012,0.3,14.5,[1,454,119,412,104,652,2,674]]]},
    'golden-computer-arcade':{bearing:353,zoom:449,look:5,group:"golden",card:[257,162,339],edges:[
      [-4372,11442.74,-4345,11465,0.2,11.55,[41,173,241,51,242,266,24,245]],
      [-4345,11465,-4331,11448,0.2,11.55,[242,51,441,129,452,254,242,266]]]},
    'golden-computer-west':{bearing:94,zoom:380,look:6,group:"golden",card:[235,152,374],edges:[
      [-4405,11387,-4419,11404,0.25,11.55,[5,117,231,26,232,259,1,243]],
      [-4419,11404,-4397,11422.14,0.25,11.55,[232,27,439,154,447,231,232,257]]]},
    'tim-ho-wan':{bearing:218,zoom:465,look:3,card:[262,121,465],edges:[
      [-3916,11763.3,-3931,11751.57,0.25,6.45,[65,16,494,17,494,257,61,259]]]},
    'man-kee':{bearing:219,zoom:718,look:3,group:"man-kee",card:[242,106,358],edges:[
      [-4293,11449.2,-4297.5,11445.6,0.2,4.7,[104,2,363,68,370,284,102,332]]]},
    'pei-ho-58':{bearing:173,zoom:391,look:5,card:[243,181,339],edges:[
      [-4439,11809,-4450,11801,0.1,11.95,[121,149,248,39,256,294,115,269]],
      [-4450,11801,-4453,11805,0.1,11.95,[248,39,343,73,354,296,256,294]]]},
    'yummy-cart-noodles':{bearing:221,zoom:582,look:3,card:[226,100,441],edges:[
      [-4321.4,11508.65,-4329,11502.14,0.2,4.8,[6,16,498,5,496,368,2,358]]]},
    'nathan-centre':{bearing:80,zoom:501,look:5,card:[245,161,471],edges:[
      [-3528.96,13213,-3527.22,13223,0.25,10.8,[37,23,483,57,490,643,15,643]]]},
    'winner-mansion':{bearing:261,zoom:515,look:5.6,card:[229,122,404],edges:[
      [-3647,12761,-3648,12755,2.4,8.4,[54,35,443,43,445,373,23,367]]]},
    'silvercorp':{bearing:258,zoom:417,look:5.8,card:[302,129,384],edges:[
      [-3656,12716,-3658.94,12702,1.7,9,[3,26,498,23,497,367,2,367]]]},
    'pat-chun':{bearing:264,zoom:508,look:5.4,card:[282,293,463],edges:[
      [-3661,12692,-3661.54,12687.1,2.3,8.2,[87,131,271,197,264,545,87,590]],
      [-3661.54,12687.1,-3662,12683,2.3,8.2,[268,182,498,282,497,512,266,545]]]},
    'wu-sang-house':{bearing:350,zoom:492,look:7,group:"wu-sang",card:[271,141,450],edges:[
      [-3636,12940,-3614,12936,0.35,12.8,[12,19,492,80,498,260,9,333]]]},
    'wu-sang-nathan':{bearing:259,zoom:254,look:16,group:"wu-sang",card:[198,385,385],edges:[
      [-3613.3,12936,-3619.3,12905,3.8,28,[6,27,320,151,357,503,7,546]]]},
    'king-wah-centre':{bearing:79,zoom:326,look:8,card:[246,164,374],edges:[
      [-3574.65,12980,-3570.2,13005.63,3.8,15.2,[108,31,353,70,386,340,94,337]]]},
    'nathan-562':{bearing:79,zoom:475,look:5.5,card:[337,148,322],edges:[
      [-3505,13340,-3503,13350,1.9,8.8,[7,66,488,2,492,358,3,337]]]},
    'dragon-centre':{bearing:318,zoom:185,look:19,group:"dragon",card:[261,204,380],edges:[
      [-4612,11575,-4598,11557,15.3,31.4,[72,253,116,229,113,322,63,341]],
      [-4598,11557,-4594,11557,15.3,31.4,[117,228,143,206,141,308,113,322]],
      [-4595,11551,-4581,11540,15.3,31.4,[144,168,201,130,198,286,140,306]],
      [-4581,11540,-4577,11529,15.3,31.4,[201,130,243,132,243,268,198,286]],
      [-4571,11525,-4556,11508,15.3,31.4,[243,131,358,46,345,235,242,268]],
      [-4577,11529,-4574,11532,15.3,31.4,[358,46,398,18,402,219,345,235]],
      [-4612,11588,-4587,11558,0.4,15.3,[59,312,144,291,143,370,50,374]],
      [-4569,11536,-4554,11518,0.4,15.3,[293,250,423,218,452,346,293,369]]]},
    'dragon-centre-entry':{bearing:318,zoom:249,look:7,group:"dragon",card:[177,239,323],edges:[
      [-4595,11551,-4581,11540,0.3,15.3,[10,119,162,136,167,329,13,364]],
      [-4581,11540,-4577,11529,0.3,15.3,[162,136,227,197,237,317,167,329]],
      [-4587,11558,-4595,11551,0.3,15.3,[2,155,54,168,58,355,1,364]],
      [-4577,11529,-4569,11536,0.3,15.3,[245,206,324,234,345,305,261,323]]]},
    'hot-in-a-pot':{bearing:258,zoom:692,look:2,card:[227,154,438],edges:[
      [-3566.45,13503,-3567.53,13498,0.2,5.8,[3,2,494,44,499,644,4,658]]]},
    'yat-sum':{bearing:349,zoom:665,look:4.2,card:[235,156,469],edges:[
      [-3544,13528.6,-3539.1,13527.62,1.6,7.1,[3,0,496,43,498,654,4,658]]]},
    'yoshinoya-522':{bearing:82,zoom:620,look:3,card:[248,101,488],edges:[
      [-3459,13589,-3458,13596,0.18,5.4,[9,40,486,5,497,370,10,373]]]},
    'chang-kee':{bearing:80,zoom:627,look:3,card:[138,121,275],edges:[
      [-3440,13699,-3439,13705,0.18,5.6,[8,57,278,18,282,367,11,329]]]},
    'green-land-court':{bearing:82,zoom:601,look:3,card:[209,146,326],edges:[
      [-3426.67,13772,-3424.5,13785,0.18,5.7,[65,1,366,155,377,347,46,373]]]},
    'red-tea':{bearing:81,zoom:520,look:6.7,card:[197,203,371],edges:[
      [-3446,13663,-3444,13675,3.5,10,[8,185,477,8,498,374,17,361]]]},
    'yat-tung-heen':{bearing:354,zoom:520,look:6.2,card:[143,180,259],edges:[
      [-3396,14097,-3387,14096.15,3.5,9.9,[12,19,332,168,348,342,17,370]]]},
    'may-may-building':{bearing:261,zoom:472,look:5,card:[319,138,361],edges:[
      [-3641,12796,-3643,12784,1.7,8.3,[6,8,495,122,491,302,7,373]]]},
    'kowloon-restaurant':{bearing:80,zoom:487,look:6.4,card:[327,119,349],edges:[
      [-3515,13288,-3513,13300,0.25,9.6,[8,4,491,116,497,308,5,370]]]},
    'kiu-kin':{bearing:80,zoom:718,look:4.6,group:"kiu-kin",card:[310,144,338],edges:[
      [-3508.25,13323.5,-3507.48,13328.12,0.2,7.5,[206,1,494,15,489,364,208,365]]]},
    'nam-kee':{bearing:80,zoom:700,look:4.6,group:"kiu-kin",card:[225,134,440],edges:[
      [-3510,13313,-3508.25,13323.5,0.2,7.5,[4,45,498,9,499,371,6,356]]]},
    'snake-king-dee':{bearing:284,zoom:783,look:2,card:[228,98,425],edges:[
      [-3564,14050,-3563,14046,0.15,3.9,[22,6,451,6,478,345,11,349]]]},
    'nathan-apartments':{bearing:78,zoom:597,look:6,card:[186,223,371],edges:[
      [-3450.08,13641,-3448,13651,2.4,10.8,[10,54,478,100,498,661,26,658]]]},
    'sushi-take-out':{bearing:81,zoom:577,look:6,card:[238,139,395],edges:[
      [-3447.5,13654,-3446.16,13662,2.4,7.6,[12,71,481,6,488,373,16,374]]]},
    'bangkok-bank':{bearing:81,zoom:451,look:6,card:[193,135,369],edges:[
      [-3442,13687,-3440,13699,2.4,9.6,[6,76,484,3,495,372,8,300]]]},
    'man-kee-next':{bearing:215,zoom:642,look:3,group:"man-kee",card:[325,123,342],edges:[
      [-4297.5,11445.6,-4302,11442,0.15,5,[202,87,478,1,480,341,193,297]]]},
    'madrid-cafe':{bearing:40,zoom:394,look:7,group:"fuk-wing",card:[254,231,424],edges:[
      [-4366,11364,-4358,11372,5.5,19.64,[186,4,384,36,393,333,164,304]],
      [-4371,11361,-4366,11364,5.5,20,[4,14,184,58,165,313,1,283]]]},
    'madrid-cafe-entrance':{bearing:43,zoom:525,look:3,group:"fuk-wing",card:[339,144,322],edges:[
      [-4366,11364,-4358,11372,0.2,5.5,[51,32,499,0,496,367,33,340]]]},
    'pho-bo':{bearing:31,zoom:638,look:3,group:"fuk-wing",card:[201,114,385],edges:[
      [-4371,11361,-4366,11364,0.2,5.5,[3,12,490,6,489,361,4,359]]]},
    'drunken-chicken':{bearing:221,zoom:681,look:6.6,card:[245,137,461],edges:[
      [-4261,11482.29,-4266,11478,3.75,9.4,[14,26,471,19,494,620,23,608]]]},
    'fishball-gor':{bearing:170,zoom:623,look:6.3,card:[204,114,391],edges:[
      [-3771,12877.36,-3778,12878.64,0.25,8.9,[19,10,462,27,495,371,21,369]]]},
    'g2000-argyle':{bearing:169,zoom:519,look:6.5,card:[209,153,383],edges:[
      [-3524,12829,-3534,12831,2.3,9.7,[24,77,345,6,369,371,4,284]]]},
    'hollywood-cafe':{bearing:260,zoom:543,look:6.4,card:[192,138,370],edges:[
      [-3749.53,12887,-3751.65,12875,0.25,9.5,[8,26,496,42,497,352,4,359]]]},
    'nam-cheong-pawn':{bearing:40,zoom:602,look:4,card:[240,151,457],edges:[
      [-4301,11753.69,-4294,11759.62,0.3,9,[14,7,493,7,492,652,11,656]]]},
    'tak-lee-pawn':{bearing:220,zoom:631,look:3,card:[219,128,378],edges:[
      [-4558,11712.57,-4565,11706.57,0.3,5.72,[147,144,368,22,403,359,144,349]]]},
    'ka-ho':{bearing:310,zoom:339,look:6,card:[224,128,429],edges:[
      [-4532,11119,-4516.4,11101,1.3,10.6,[25,10,495,7,497,270,15,282]]]},
    'lee-garden-one':{bearing:184,zoom:37,look:161,card:[231,142,102],edges:[
      [-2021.8,17350.7,-2042.7,17336.3,62,184,[183,151,229,147,229,340,183,340]],
      [-2045,17331,-2066,17339,62,184,[231,147,280,147,280,345,231,345]],
      [-2020.4,17351.7,-2045.3,17334.5,184,219,[183,109,229,105,229,147,183,151]],
      [-2045.3,17334.5,-2063.4,17341.4,184,219,[231,105,280,105,280,147,231,147]]]},
    'sino-plaza':{bearing:165,zoom:30,look:95,edges:[
      [-2250,17008,-2271,17015,16,161,[194,282,243,282,243,548,193,548]],
      [-2271,17015,-2274,17018,16,161,[243,215,272,215,272,548,243,548]],
      [-2275,17017,-2280,17019,16,161,[274,151,296,151,296,548,274,548]],
      [-2285,17021,-2296,17026,16,161,[298,215,330,215,330,548,298,548]]]},
    'sogo-causeway-bay':{bearing:0,zoom:185,look:11,card:[217,566,152],edges:[
      [-2116,17158,-2082,17156,1,15,[93,519,232,562,232,612,98,560]],
      [-2082,17156,-2042,17155,1,15,[232,562,427,628,419,686,232,612]],
      [-2116,17158,-2082,17156,15.2,67,[54,198,239,208,247,526,90,477]],
      [-2082,17156,-2042,17155,15.2,67,[268,216,464,230,400,591,258,550]]]},
    'windsor-house':{bearing:222,zoom:46,look:70,edges:[
      [-1811,17154,-1877,17121,26,108,[168,42,334,135,344,497,168,492]]]},
    'world-trade-centre':{bearing:343,zoom:40,look:92,card:[288,530,242],edges:[
      [-2094,17048,-2063,17032,37,148,[179,38,290,46,317,337,151,332]],
      [-2094,17048,-2063,17032,7,37,[178,388,393,394,420,571,166,570]]]},
    'times-square':{bearing:154,zoom:182,look:18,card:[273,343,182],edges:[
      [-2268,17346,-2297,17359,5,71,[191,113,333,137,402,406,187,386]],
      [-2270,17368,-2292,17378,72,113,[202,3,302,3,334,139,197,112]]]},
    'lee-theatre-plaza':{bearing:158,zoom:87,look:51,card:[242,222,190],edges:[
      [-2193,17348,-2215,17357,3,84,[207,92,294,86,328,602,178,600]],
      [-2178,17387,-2193,17348,12,83,[179,162,202,103,177,498,150,514]],
      [-2215,17357,-2204,17384,9,83,[298,99,344,186,391,560,328,568]]]},
    'causeway-bay-plaza-1':{bearing:90,zoom:233,look:13,edges:[
      [-2234,17130,-2254,17138,2,23,[75,389,183,287,177,532,61,539]],
      [-2256,17143,-2244,17173,2,23,[187,288,294,316,319,527,180,533]]]},
    'the-peninsula-hong-kong':{bearing:354,zoom:36,look:62,card:[248,218,428],edges:[
      [-3408,15540,-3385,15538,4,41,[50,106,173,125,152,313,14,310]],
      [-3386,15519,-3354,15516,2,41,[166,187,322,203,340,347,158,348]],
      [-3354,15516,-3349,15535,4,41,[324,204,384,166,406,309,341,312]],
      [-3349,15535,-3326,15533,4,41,[385,166,446,178,481,311,407,309]],
      [-3392,15495,-3349,15491,42,116,[171,33,280,58,295,198,165,186]]]},
    'chungking-mansions':{bearing:95,zoom:193,look:18,card:[275,466,282],edges:[
      [-3307,15346,-3305,15380,1,55,[131,44,357,178,415,534,152,618]],
      [-3305,15384,-3304,15408,8,56,[361,181,444,220,498,467,409,485]]]},
    'isquare':{bearing:320,zoom:121,look:29,card:[257,278,360],edges:[
      [-3379,15350,-3339,15348,25,54,[84,155,236,70,236,385,61,418]],
      [-3339,15348,-3344,15258,3,54,[239,72,360,232,381,589,244,648]],
      [-3383,15288,-3342,15286,67,93,[351,129,390,117,405,192,378,202]]]},
    'one-peking-road':{bearing:352,zoom:45,look:81,edges:[
      [-3585,15429,-3548,15424,29,123,[260,80,364,46,376,404,238,416]],
      [-3549,15419,-3542,15418,24,114,[366,155,383,150,403,402,378,405]],
      [-3542,15418,-3544,15405,22,114,[384,150,401,199,423,447,404,435]]]},
    'the-mira-hong-kong':{bearing:87,zoom:98,look:24,card:[332,87,165],edges:[
      [-3334,14933,-3331,14988,10,36,[193,37,418,109,438,204,200,217]]]},
    'silvercord':{bearing:271,zoom:157,look:20,edges:[
      [-3583,15284,-3580,15266,1,39,[134,86,185,20,162,241,113,240]],
      [-3580,15266,-3585,15248,1,39,[190,4,291,26,294,230,167,242]]]},
    'tsim-sha-tsui-centre-and-empire-centre':{bearing:319,zoom:39,look:30,edges:[
      [-2760,15263,-2702,15211,2,40,[56,186,149,148,127,284,36,281]],
      [-2702,15211,-2726,15185,11,40,[151,148,218,179,215,219,137,198]],
      [-2672,15185,-2645,15161,2,39,[249,107,388,53,450,298,244,292]]]},
    'hotel-icon':{bearing:39,zoom:48,look:71,edges:[
      [-2577,14876,-2552,14904,44,108,[199,51,349,82,361,319,196,264]],
      [-2579,14883,-2566,14896,4,43,[122,310,256,319,256,535,113,530]]]},
    'rosewood-hong-kong':{bearing:159,zoom:22,look:154,edges:[
      [-2945,15505,-2976,15507,35,238,[78,73,104,71,104,343,75,339]],
      [-2949,15505.3,-2976,15507,238,271,[79,28,103,23,104,71,78,73]],
      [-2975,15510,-2982,15510,35,239,[105,84,111,85,111,380,105,382]],
      [-2981,15514,-2985,15514,35,239,[112,85,115,85,115,379,112,380]],
      [-2985,15514,-2985,15520,35,239,[116,86,122,86,122,373,116,379]],
      [-2987,15520,-2984.7,15544,204,271,[105,24,136,31,136,83,105,82]],
      [-2987,15520,-2983,15562,35,204,[106,85,159,92,162,312,105,383]]]},
    'the-masterpiece':{bearing:39,zoom:24,look:166,edges:[
      [-3187.3,15226.6,-3168,15242.8,71,245,[114,45,171,76,178,486,120,501]],
      [-3170,15246.8,-3161.9,15254,71,245,[176,77,198,92,201,481,183,485]],
      [-3157.9,15252,-3137.7,15270.2,71,245,[201,96,236,116,236,469,203,480]],
      [-3189.1,15219.2,-3187.3,15226.6,71,245,[91,56,113,46,119,501,101,491]]]},
    'k11-musea':{bearing:188,zoom:74,look:27,card:[210,228,268],edges:[
      [-3066,15561,-3091,15566,1,42,[111,206,209,187,211,326,109,329]],
      [-3094,15565,-3120,15574,1,42,[214,188,344,196,345,326,213,326]],
      [-3120,15574,-3144,15592,4,40,[346,202,363,207,371,292,347,294]]]},
    'china-hong-kong-city':{bearing:103,zoom:37,look:39,edges:[
      [-3857,14875,-3855,14889,14,56,[224,141,244,139,244,218,224,218]],
      [-3855,14896,-3853,14910,14,56,[262,136,295,132,296,216,262,216]],
      [-3853,14921,-3849,14938,14,55,[315,126,350,122,353,215,315,215]],
      [-3849,14938,-3785,14924,14,55,[352,123,380,134,381,211,354,215]],
      [-3850,14948,-3847,14965,14,56,[382,118,443,112,447,213,385,214]],
      [-3847,14965,-3779,14951,14,56,[444,113,479,137,482,209,448,213]]]},
    'kowloon-shangri-la':{bearing:324,zoom:54,look:26,edges:[
      [-2842,15336,-2786,15286,13,40,[195,13,370,111,373,192,196,203]],
      [-2879,15298,-2845,15337,13,40,[141,30,190,14,190,204,142,203]]]},
    'wing-on-plaza':{bearing:320,zoom:62,look:30,edges:[
      [-2890,15371,-2852,15337,12,37,[316,14,430,50,458,176,332,166]],
      [-2925,15332,-2890,15371,12,37,[248,91,313,14,329,167,245,168]]]},
    'intercontinental-grand-stanford':{bearing:323,zoom:65,look:26,card:[156,229,127],edges:[
      [-2591,15113,-2555,15080,8,39,[107,64,264,86,238,274,96,301]]]},
    'langham-place':{bearing:85,zoom:22,look:161,card:[306,293,177],edges:[
      [-3722.1,12867.1,-3729.2,12871.4,51,226,[92,133,113,126,114,465,85,465]],
      [-3730.1,12873,-3730.9,12882,51,226,[113,126,133,125,124,463,114,465]],
      [-3728,12886,-3728.9,12892.9,51,226,[134,155,156,148,153,460,128,460]],
      [-3725.8,12897.1,-3707,12908.8,51,226,[156,148,187,165,185,465,154,460]],
      [-3761,12932,-3752,12983,76,149,[215,263,363,253,364,393,216,394]]]},
    'grand-century-place':{bearing:13,zoom:51,look:54,edges:[
      [-3374,12414,-3371,12424,18,55,[99,140,107,144,110,272,103,270]],
      [-3371,12424,-3367,12433,18,55,[107,144,122,148,124,274,110,272]],
      [-3367,12433,-3359,12442,18,55,[122,148,149,151,151,276,124,274]],
      [-3359,12442,-3349,12448,18,55,[149,151,180,151,182,276,151,276]],
      [-3349,12448,-3335,12451,18,55,[180,151,210,150,213,274,182,276]],
      [-3335,12451,-3323,12423,18,55,[210,150,245,140,247,269,213,274]],
      [-3313,12455,-3303,12457,18,58,[253,143,294,143,295,270,254,270]],
      [-3303,12457,-3291,12457,18,58,[294,143,327,140,328,266,295,270]],
      [-3291,12457,-3283,12455,18,58,[327,140,343,136,344,263,328,266]],
      [-3283,12455,-3273,12450,18,58,[343,136,352,133,350,261,344,263]]]},
    'megabox':{bearing:351,zoom:30,look:78,card:[191,320,313],edges:[
      [384,12838,451,12832,5,54,[46,401,298,363,303,527,36,558]],
      [451,12832,475,12803,12,54,[301,363,389,351,401,512,304,527]],
      [369,12826,464,12816,55,93,[54,262,369,195,387,351,43,399]],
      [353,12786,398,12789,94,162,[115,151,234,107,234,220,108,248]],
      [429,12786,472,12775,94,163,[268,98,422,66,443,174,268,208]]]},
    'manulife-financial-centre':{bearing:19,zoom:37,look:71,edges:[
      [1936,14100,1966,14136,65,90,[88,63,181,59,181,114,88,114]],
      [1966,14136,1984,14158,65,90,[181,59,240,57,240,120,181,120]],
      [1984,14158,2013,14194,5,90,[241,57,332,54,333,289,241,290]],
      [2024,14195,2056,14169,5,90,[335,71,421,76,421,288,335,289]]]},
    'one-island-east':{bearing:168,zoom:18,look:172,edges:[
      [942.5,16501.2,922.2,16481.2,28,285,[185,116,253,61,253,902,98,906]],
      [922.2,16481.2,919.3,16480,28,285,[255,70,269,70,274,938,250,931]],
      [919.3,16480,916.6,16480,28,285,[269,70,282,71,295,938,274,938]],
      [916.6,16480,913.8,16481.1,28,285,[282,71,292,75,308,938,295,938]],
      [913.8,16481.1,891.7,16502.8,28,285,[296,62,332,112,413,924,323,924]]]},
    'international-commerce-centre':{bearing:91,zoom:12,look:266,edges:[
      [-4570.9,14563.4,-4595.5,14589.8,32,477,[219,57,246,40,246,412,202,509]],
      [-4595.5,14589.8,-4596.4,14597.1,32,477,[247,47,251,47,249,408,246,412]],
      [-4596.4,14601.6,-4594.6,14608,32,477,[251,47,255,47,256,414,249,408]],
      [-4594.6,14608,-4566.4,14632.5,32,477,[257,41,285,60,301,510,256,412]]]},
    'ocean-terminal':{bearing:351,zoom:57,look:11,edges:[
      [-3977,15579.1,-3803,15541.6,2,18,[117,180,463,123,463,216,117,209]]]},
    'the-gateway':{bearing:87,zoom:33,look:70,edges:[
      [-3782,15182,-3778,15210,25,109,[113,141,122,138,122,202,113,207]],
      [-3778,15210,-3772,15232,25,109,[122,138,131,135,131,196,122,202]],
      [-3761,15271,-3761,15287,25,109,[164,122,175,118,175,179,164,184]],
      [-3761,15287,-3754,15323,25,109,[175,118,182,116,182,178,175,179]]]},
    'sun-hung-kai-centre':{bearing:42,zoom:24,look:131,edges:[
      [-2863,17138,-2860,17166,39,211,[179,95,238,14,228,449,119,510]],
      [-2860,17166,-2858,17169,39,211,[239,15,252,12,254,448,229,448]],
      [-2858,17169,-2815,17165,39,211,[253,13,309,56,355,428,255,455]]]},
    'china-online-centre':{bearing:340,zoom:29,look:128,edges:[
      [-2699,17282,-2688,17282,124,192,[220,43,234,36,234,190,217,199]],
      [-2688,17282,-2672,17278,54,188,[256,108,289,127,357,456,282,427]],
      [-2672,17278,-2680,17251,54,188,[290,129,298,157,361,443,354,439]]]},
    'qre-plaza':{bearing:190,zoom:87,look:50,edges:[
      [-3312,17741,-3331,17730,19,73,[213,46,252,10,247,458,160,446]],
      [-3331,17730,-3338,17741,19,73,[256,8,343,108,428,544,266,471]]]},
    'wu-chung-house':{bearing:175,zoom:64,look:91,edges:[
      [-3235,17811,-3288,17797,46,129,[173,138,254,11,254,278,149,268]],
      [-3288,17797,-3300,17792,46,129,[269,6,352,41,403,301,289,353]]]},
    'nina-tower':{bearing:27,zoom:16,look:179,edges:[
      [-9453,7340,-9445,7373,38,247,[144,201,182,193,183,499,143,503]],
      [-9445,7373,-9442,7377,38,247,[182,193,190,193,190,499,183,499]],
      [-9442,7377,-9437,7378,38,247,[190,193,200,194,200,498,190,499]],
      [-9437,7380,-9406,7372,38,247,[201,194,246,198,248,496,202,498]],
      [-9447.8,7343,-9441.4,7369.4,247,298,[152,79,198,65,199,192,151,200]],
      [-9435,7375,-9410.2,7368.6,247,298,[201,18,243,25,246,198,201,194]],
      [-9384,7370,-9375,7385,36,152,[265,324,293,321,293,510,265,510]],
      [-9375,7385,-9374,7402,36,152,[293,321,313,319,313,510,293,510]],
      [-9374,7402,-9378,7414,36,152,[313,319,324,316,324,510,313,510]],
      [-9378,7414,-9367,7416,36,152,[330,316,363,317,366,509,330,510]]]},
    'hang-lung-centre':{bearing:69,zoom:392,look:3,card:[250,163,465],edges:[
      [-1927,17159.33,-1923,17171.56,0.2,6.5,[13,12,483,12,483,317,13,317]]]},
    'ocean-centre':{bearing:76,zoom:61,look:30,edges:[
      [-3741,15387,-3722,15384,9,42,[83,51,126,46,126,174,83,175]],
      [-3722,15384,-3711,15385,10,42,[126,46,139,51,139,169,126,169]],
      [-3711,15385,-3705,15388,10,42,[139,51,154,56,154,168,139,169]],
      [-3705,15388,-3695,15397,10,42,[154,56,181,62,181,167,154,168]],
      [-3695,15397,-3690,15408,10,42,[181,62,214,64,214,166,181,167]],
      [-3690,15408,-3690,15420,10,42,[214,64,246,65,246,166,214,166]],
      [-3690,15420,-3693,15429,10,42,[246,65,271,63,271,167,246,166]],
      [-3693,15429,-3698,15435,10,42,[271,63,290,61,290,168,271,167]],
      [-3698,15435,-3709,15443,10,42,[290,61,311,57,311,169,290,168]],
      [-3709,15443,-3729,15448,10,42,[311,57,322,54,322,169,311,169]],
      [-3729,15448,-3725,15465,9,42,[323,24,393,15,393,175,323,175]]]},
    'great-eagle-centre-and-harbour-centre':{bearing:4,zoom:70,look:78,edges:[
      [-3073,17058,-3070,17091,12,120,[94,95,191,29,184,550,84,551]],
      [-3070,17091,-3026,17088,12,120,[197,31,291,142,295,555,198,550]],
      [-3000,17052,-2997,17086,12,120,[297,210,331,194,333,549,299,549]],
      [-2997,17086,-2954,17082,12,120,[335,201,383,265,388,551,336,551]]]},
    'citic-tower':{bearing:199,zoom:39,look:66,
      edges:[[-3821,17103,-3857,17090,13,114,[149,62,344,62,344,511,149,511]],
             [-3818,17105,-3821,17103,13,114,[132,66,149,62,149,511,132,511]],
             [-3857,17090,-3861,17090,13,114,[344,62,362,65,362,511,344,511]]]},
    'far-east-finance-centre':{bearing:194,zoom:32,look:92,
      edges:[[-4151,17185,-4180,17160,32,151,[228,58,354,58,353,502,225,502]],
             [-4180,17160,-4195,17179,32,151,[355,58,365,66,365,502,354,502]]]},
    'hopewell-centre':{bearing:2,zoom:24,look:125,edges:hopewellFront()},
    'harcourt-house':{bearing:184,zoom:51,look:56,
      edges:[[-3521,17286,-3582,17281,10,93,[102,29,410,149,464,581,20,575]]]},
    'china-resources-building':{bearing:161,zoom:30,look:110,
      edges:[[-2962,17163,-3019,17168,47,174,[186,35,339,120,399,556,127,556]],
             [-2959,17201,-2962,17163,47,174,[145,138,182,42,123,555,75,555]]]},
    // Lippo’s two shafts and alternating projecting bays, fitted independently.
    'lippo-centre':{bearing:33,zoom:35,look:116,
      edges:[[-4248.2,17259.4,-4234.1,17259.4,49,167,[132,61,197,45,198,467,126,467]],
             [-4209.4,17291.3,-4195.3,17290.5,50,181,[305,31,370,16,380,451,314,459]],
             [-4261,17255,-4250,17264,120.4,158.2,[131,86,198,71,196,190,131,203]],
             [-4224,17286,-4211,17296,130.2,171.1,[305,55,368,45,372,192,306,203]],
             [-4250,17264,-4232,17264,74,113.5,[132,249,199,242,198,378,128,388]],
             [-4211,17296,-4193,17295,80,122.8,[310,242,375,233,380,365,312,375]],
             [-4261,17255,-4250,17264,27.5,67.1,[126,445,196,438,193,566,124,570]],
             [-4224,17286,-4211,17296,49,72.5,[317,420,381,415,382,457,318,481]],
             [-4256.8,17252.4,-4248.2,17259.4,67.1,120.4,[110,217,129,213,124,384,107,390]],
             [-4219.5,17283.5,-4209.4,17291.3,72.5,130.2,[289,214,308,209,310,373,290,376]]]},
    'central-plaza':{bearing:125,zoom:19,look:219,
      edges:[[-3223,17133,-3218,17201,104,298,[242,215,321,231,320,606,242,599]]]},
    'the-murray':{bearing:318,zoom:50,look:50,
      edges:[[-4577,17427,-4546,17391,13,87,[124,31,395,60,394,479,122,483]],
             [-4600,17409,-4580,17427,13,87,[98,82,117,40,114,483,96,469]]]},
    'bank-of-america-tower':{bearing:191,zoom:42,look:76,
      edges:[[-4248,17108,-4287,17097,51,115,[151,127,279,90,288,400,136,408]],
             [-4287,17097,-4296,17128,51,115,[282,101,331,205,340,404,291,400]]]},
    'hong-kong-arts-centre':{bearing:150,zoom:81,look:49,
      edges:[[-3470,17151,-3484,17158,35,64,[191,123,263,105,263,293,164,312]]]},
    'hong-kong-club-building':{bearing:104,zoom:58,look:54,
      edges:[[-4483,17002,-4489,17006,40,85,[121,129,153,130,145,306,108,301]],
             [-4489,17006,-4489,17017,40,85,[153,130,212,130,212,302,145,306]],
             [-4489,17017,-4494,17024,40,85,[212,130,255,127,261,299,212,302]],
             [-4494,17024,-4492,17032,40,85,[255,127,310,114,320,294,261,299]],
             [-4492,17032,-4497,17036,40,85,[310,114,356,101,374,290,320,294]]]},
    'immigration-tower':{bearing:31,zoom:33,look:111,
      edges:[[-3254,17235,-3231,17233,43,178,[193,31,305,110,380,523,161,500]],
             [-3274,17204,-3273,17219,43,178,[126,123,179,39,135,496,47,489]]]},
    'revenue-tower':{bearing:37,zoom:33,look:112,
      edges:[[-3393,17193,-3389,17233,38,178,[164,126,235,29,236,555,135,578]],
             [-3376,17237,-3352,17235,38,178,[250,29,345,86,396,526,257,527]]]},

    // Connaught Road frontage, below the setbacks.
    'wing-on-house':{bearing:233,zoom:105,look:53,
      edges:[[-4901,16742,-4920,16717,15,80,[150,61,338,61,431,560,84,562]]]},
    // North glazing behind the tower's existing diagonal steel members.
    'bank-of-china-tower':{bearing:179,zoom:57,look:143,
      edges:[[-4392.31,17249.29,-4437.24,17236.18,112,163,[198,449,301,455,303,566,198,564]]]},
    // HSBC's north glass bay sits behind the suspended trusses.
    'hsbc-building':{bearing:195,zoom:40,look:85,
      edges:[[-4602.41,17139.67,-4647.52,17127.2,22,142,[191,118,302,118,302,568,191,568]]]},
    // The east bay below Standard Chartered's stepped crown.
    'standard-chartered-bank-building':{bearing:246,zoom:195,look:112,
      edges:[[-4675,17150,-4671,17134,54,141,[245,222,279,221,294,647,242,647]]]},
    // One Exchange Square, east-facing flat section and adjacent return.
    'exchange-square':{bearing:250,zoom:60,look:128,
      edges:[[-4726,16812,-4722,16804,30,177,[94,99,108,80,105,524,88,532]],
             [-4722,16804,-4734,16797,30,177,[112,81,159,86,157,524,107,524]]]},
    'entertainment-building':{bearing:189,zoom:68,look:120,
      edges:[[-4935,17011,-4959,17007,29,176,[185,176,274,160,350,555,98,591]]]},
    'central-building':{bearing:25,zoom:152,look:44,
      edges:[[-4892,17036,-4867,17069,15,58,[253,21,353,185,379,403,245,398]]]},
    'alexandra-house':{bearing:145,zoom:96,look:76,
      edges:[[-4737,16996,-4756,17010,21,122,[200,53,318,37,340,578,110,580]]]},
    // Follow the faceted curve of Man Yee's corner in three pieces.
    'man-yee-building':{bearing:269,zoom:141,look:65,
      edges:[[-4963,16786,-4964,16782,19,88,[249,185,283,137,268,467,207,504]],
             [-4964,16782,-4969,16773,19,88,[283,137,321,96,367,439,268,467]],
             [-4969,16773,-4977,16766,19,88,[321,96,347,75,439,425,367,439]]]},
    'hang-seng-bank-headquarters-building':{bearing:286,zoom:108,look:36,
      edges:[[-4967,16700,-4949,16686,12,62,[219,23,278,14,278,235,219,245]]]},
    // South-facing fins, below the stepped cap and above the foreground.
    'the-center':{bearing:16,zoom:24,look:191,
      edges:[[-5149,16686.6,-5137.5,16691.9,96,289,[181,269,204,272,206,649,183,642]],
             [-5137.5,16691.9,-5128,16700.4,96,289,[207,272,239,262,240,646,208,649]],
             [-5128,16700.4,-5122.7,16696.7,96,289,[243,261,268,263,268,649,244,645]],
             [-5122.7,16696.7,-5116.4,16697.8,96,289,[270,263,283,259,283,645,270,649]]]},
    // Harbour elevation, split at the bend in the model. Stop above the crane.
    'jardine-house':{bearing:204,zoom:25,look:111,
      edges:[[-4639,16855,-4666,16836,66,175,[171,66,266,68,267,405,172,405]],
             [-4666,16836,-4685,16826,66,175,[266,68,327,69,329,405,267,405]],
             [-4656,16882,-4639,16855,66,175,[133,74,164,67,165,405,133,405]]]},
    // Recessed shaft above the podium, seen from the north.
    'cheung-kong-center':{bearing:177,zoom:19,look:183,
      edges:[[-4496,17238.9,-4526.1,17205,74,279,[196,102,248,60,246,432,189,439]],
             [-4528,17205,-4560,17235.1,74,279,[251,60,317,95,326,435,251,432]]]},
    'chater-house':{bearing:195,zoom:68,look:70,
      edges:[[-4712,16928,-4759,16915,15,116,[71,166,232,63,240,578,34,589]]]},
    'world-wide-house':{bearing:346,zoom:55,look:70,
      edges:[[-4807,16936,-4785,16905,21,104,[198,23,351,60,390,441,178,448]]]},
    'lui-seng-chun':{bearing:214,zoom:145,look:9,
      edges:[[-4055.12,12222.9,-4064.1,12215.38,4.2,15.46, [56,109,137,47,135,226,52,236]]]},
    'oi-man-estate':{bearing:348,zoom:49,look:24,
      edges:[[-2734,13555,-2647,13554,16,46.6,[21,152,197,138,197,225,21,248]]]},
    'jockey-club-creative-arts-centre':{bearing:310,zoom:76,look:14,
      edges:[[-3998,11156,-3958,11108,4.5,28.2,[86,74,451,90,451,283,86,282]]]},
    // Shun Hing Centre is visible on the left (north) of the west elevation.
    'chun-shing-factory-estate':{bearing:108,zoom:37,look:45,
      edges:[[-8759,8158,-8726,8246,16,84,[141,91,352,43,359,231,137,256]],
             [-8772,8144,-8766,8160,16,85,[102,87,128,82,118,249,91,249]],
             [-8734,8249,-8727,8266,17,85,[356,28,402,14,420,232,367,231]]]},
    'the-merton':{bearing:124,zoom:26,look:103,
      edges:[[-8077,16791,-8088,16807,23,187,[65,42,135,57,136,650,75,611]]]}
  };
  for(const [slug,name,kind,x,z,year,author,license,terms,source,aliases] of sites){
    const key='photo-'+slug, wall=walls[slug];
    const file='explorer-photo-'+slug+'.jpg';
    const photo={key,slug,name,kind,x,z,year,author,license,terms,source,aliases,wall,url:embedded[file]||file};
    const thumb='explorer-photo-thumb-'+slug+'.jpg';
    photo.thumb=kind>=4?(embedded[thumb]||thumb):photo.url;
    photos.set(key,photo);
    HarbourOutdoors.places[key]={name,x:50+x/87,y:50+z/58,zoom:kind===0?40:kind>4&&wall?.zoom>100?20:12,
      streetPhoto:kind>=5&&wall?.look<18,detailZoom:wall?.zoom||(kind===0?45:10),bearing:wall?.bearing??15,tilt:wall?76:52,
      photoHeight:wall?.look??[10,38,20,74][kind]??90,detail:types[kind]+' · '+year+' · '+author+' · '+license};
  }
  function cropBounds(photo){
    const coords=photo.wall.edges.flatMap(edge=>edge[6]);
    const xs=coords.filter((_,i)=>!(i%2)),ys=coords.filter((_,i)=>i%2);
    const left=Math.min(...xs),top=Math.min(...ys);
    return {left,top,width:Math.max(...xs)-left,height:Math.max(...ys)-top};
  }
  // Give the plan a close-up of the actual photographed area. Keep the source
  // perspective and leave the full frame available in the comparison dialog.
  function detailCard(card,photo){
    const canvas=card.querySelector('canvas'),img=card.querySelector('img');
    canvas.hidden=true;
    img.onload=null;
    if(photo.kind<4||!photo.wall)return;
    img.onload=()=>{
      const box=cropBounds(photo);
      const scale=img.naturalWidth/500;
      // Optional centre and width in the reference image, for a sign or
      // entrance that would otherwise fall outside the landscape card.
      const [cx,cy,width]=photo.wall.card??[box.left+box.width/2,box.top+box.height/2,box.width];
      const w=Math.min(img.naturalWidth,img.naturalHeight*canvas.width/canvas.height,Math.max(100,width*scale));
      const h=w*canvas.height/canvas.width;
      const left=Math.max(0,Math.min(img.naturalWidth-w,cx*scale-w/2));
      const top=Math.max(0,Math.min(img.naturalHeight-h,cy*scale-h/2));
      canvas.getContext('2d').drawImage(img,left,top,w,h,0,0,canvas.width,canvas.height);
      canvas.hidden=false;
    };
  }
  // The chart stays orthographic. Pin an elevation photo to its site
  // and trace the segment used in 3D instead of putting wall art on roofs.
  let frame;
  function plan(view=frame){
    frame=view;
    const svg=document.getElementById('hd-photo-plan');
    if(!svg||!view)return;
    const photo=photos.get(document.getElementById('scene').dataset.northPlace);
    svg.toggleAttribute('hidden',!photo);
    if(!photo)return;
    const [px,py]=view.project(photo.x,photo.z);
    svg.toggleAttribute('hidden',px<0||py<0||px>view.width||py>view.height);
    const pin=svg.querySelector('circle');
    pin.setAttribute('cx',px);
    pin.setAttribute('cy',py);
    const card=document.getElementById('hd-photo');
    const w=view.width<781?98:138;
    const left=Math.max(10,Math.min(view.width-w-10,px-w-30));
    const top=Math.min(view.height-210,Math.max(view.height<=500?70:view.width<781?133:86,py-(w===98?107:128)));
    card.style.setProperty('--photo-left',left+'px');
    card.style.setProperty('--photo-top',top+'px');
    svg.querySelector('line').setAttribute('x1',left+w*.65);
    svg.querySelector('line').setAttribute('y1',top+44);
    svg.querySelector('line').setAttribute('x2',px);
    svg.querySelector('line').setAttribute('y2',py);
    svg.querySelector('path').setAttribute('d',photo.wall?.edges.map(([a,b,c,d])=>
      'M'+view.project(a,b).join(' ')+'L'+view.project(c,d).join(' ')).join(' ')||'');
  }
  const init=HarbourOutdoors.init;
  HarbourOutdoors.init=(...args)=>{
    const chart=init(...args);
    for(const i of [22,23,24,19,20,21,9,17,18,11,15,16,7,13,14,5,6,4,8,10,12,0,1,2,3]){
      const type=types[i];
      const group=document.createElement('optgroup');
      group.label='Photos · '+type;
      for(const photo of photos.values())if(photo.kind===i)group.append(new Option(photo.name,photo.key));
      args[1].append(group);
    }
    return view=>{chart(view);if(view)plan(view);};
  };

  // Render a photograph only on its registered edges, using the existing
  // perspective pass, depth buffer and texture unit. No extra sampler required.
  // Neighbouring landmarks use small images. Keep their slots stable when
  // distance ordering changes so panning doesn't re-upload the same texture.
  const commercial=[...photos.values()].filter(p=>p.kind>=4 && p.wall);
  function nearby(x,z,selected){
    const distance=p=>Math.hypot(p.x-x,p.z-z);
    // Keep other angles of the selected frontage visible across the
    // street even when a different site is closer. Only the selected site
    // can use extra slots, with one small texture per additional angle.
    const group=selected?.wall?.group;
    const rank=p=>group&&p.wall.group===group ? distance(p)-225 : distance(p);
    const candidates=commercial.filter(p=>p!==selected && distance(p)<225);
    const limit=group?Math.max(3,candidates.filter(p=>p.wall.group===group).length):3;
    return candidates.sort((a,b)=>rank(a)-rank(b)).slice(0,limit);
  }
  function bind(gl,attrs,ground,refresh){
    const focus=slot(gl,attrs,ground,refresh,false);
    const neighbours=Array.from({length:3},()=>slot(gl,attrs,ground,refresh,true));
    return (target,selected,marketTexture)=>{
      const x=target[0]/.022,z=target[2]/.022;
      const photo=photos.get(selected);
      focus.draw(photo?.wall && Math.hypot(photo.x-x,photo.z-z)<320?photo:null,marketTexture);
      const wanted=nearby(x,z,photo);
      while(neighbours.length<wanted.length)neighbours.push(slot(gl,attrs,ground,refresh,true));
      const pending=wanted.filter(p=>!neighbours.some(slot=>slot.current()===p));
      for(const slot of neighbours){
        const current=slot.current();
        slot.draw(wanted.includes(current)?current:pending.shift()||null,marketTexture);
      }
    };
  }
  function slot(gl,attrs,ground,refresh,small){
    const buffer=gl.createBuffer(),texture=gl.createTexture();
    const maxSide=Math.min(small?1024:2048,gl.getParameter(gl.MAX_TEXTURE_SIZE));
    let active=null,count=0;
    function prepare(photo){
      active=photo;count=0;
      if(!photo)return;
      const image=new Image();
      image.onload=()=>{
        if(active!==photo||gl.isContextLost())return;
        // Contiguous photos must share a ground sample even where the
        // bookmarks are on opposite pavements. Match the tower model.
        const origin=photo.wall.group==='hysan'?photos.get('photo-hysan-place-tower'):photo;
        const data=[],base=ground(origin.x*.022,origin.z*.022);
        // Crop before uploading. WebGL 1 requires power-of-two textures for
        // mipmaps, which keep window grids stable at a distance. Normalized
        // coordinates below retain the original proportions on each wall.
        const box=cropBounds(photo),scale=image.width/500;
        const size=n=>Math.min(maxSide,2**Math.round(Math.log2(Math.max(1,n*scale))));
        const crop=document.createElement('canvas');
        crop.width=size(box.width);
        crop.height=size(box.height);
        crop.getContext('2d').drawImage(image,box.left*scale,box.top*scale,
          box.width*scale,box.height*scale,0,0,crop.width,crop.height);
        for(const [x,z,X,Z,lo,hi,q] of photo.wall.edges){
          const len=Math.hypot(X-x,Z-z);
          // Move a few centimetres towards the viewer to prevent depth fighting.
          const dx=-(Z-z)/len*.14,dz=(X-x)/len*.14;
          // Rectify converging verticals in street-level photos. The diagonal
          // intersection gives the homogeneous weights at the four corners.
          const ax=q[4]-q[0],ay=q[5]-q[1],bx=q[6]-q[2],by=q[7]-q[3];
          const det=ax*by-ay*bx;
          const t=((q[2]-q[0])*by-(q[3]-q[1])*bx)/det;
          const r=((q[2]-q[0])*ay-(q[3]-q[1])*ax)/det;
          function point(u,v){
            const a=(1-v)*(1-u)*(1-t),b=(1-v)*u*(1-r),c=v*u*t,d=v*(1-u)*r;
            const pixel=k=>(a*q[k]+b*q[k+2]+c*q[k+4]+d*q[k+6])/(a+b+c+d);
            data.push((x+dx+u*(X-x))*.022,base+(hi+(lo-hi)*v)*.022,(z+dz+u*(Z-z))*.022,
              (pixel(0)-box.left)/box.width,(pixel(1)-box.top)/box.height,0,-70);
          }
          for(let j=0;j<10;j++)for(let i=0;i<8;i++){
            const a=i/8,b=(i+1)/8,t=j/10,d=(j+1)/10;
            point(a,d);point(b,d);point(b,t);point(a,d);point(b,t);point(a,t);
          }
        }
        const old=gl.getParameter(gl.TEXTURE_BINDING_2D);
        gl.bindTexture(gl.TEXTURE_2D,texture);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,crop);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
        for(const axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,axis,gl.CLAMP_TO_EDGE);
        gl.bindTexture(gl.TEXTURE_2D,old);
        const previous=gl.getParameter(gl.ARRAY_BUFFER_BINDING);
        gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
        gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);
        gl.bindBuffer(gl.ARRAY_BUFFER,previous);
        count=data.length/7;
        refresh();
      };
      image.src=small?photo.thumb:photo.url;
    }
    function draw(near,marketTexture){
      if(near!==active)prepare(near);
      if(!count)return;
      const unit=gl.getParameter(gl.ACTIVE_TEXTURE);
      gl.activeTexture(gl.TEXTURE0+8);
      gl.bindTexture(gl.TEXTURE_2D,texture);
      gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
      attrs.forEach((a,i)=>gl.vertexAttribPointer(a,i===2?1:3,gl.FLOAT,false,28,i*12));
      gl.drawArrays(gl.TRIANGLES,0,count);
      gl.bindTexture(gl.TEXTURE_2D,marketTexture);
      gl.activeTexture(unit);
    }
    return {draw,current:()=>active};
  }
  return {photos,types,bind,plan,detailCard,nearby};
})();
