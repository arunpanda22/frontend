import type { RunParams } from "./types";

// Dummy data. The placement and search-term rows below are the real metrics from the sample
// output files (campaign_placement.xlsx, search_term_actions.xlsx), plus a few extra search
// terms and one no-sales campaign so reruns with a different target ROAS visibly change results.
// In production none of this exists on the frontend: the Lambda writes the result file to S3
// and the backend returns it.

/** Saved account-level target ROAS (set on the settings page). */
export const ACCOUNT_TARGET_ROAS = 5;

/** Script defaults the Lambda uses. Only changeable per run, through the rerun panel. */
export const DEFAULT_PARAMS: RunParams = {
  targetRoas: ACCOUNT_TARGET_ROAS,
  lookbackDays: 31,
  minBid: 2.1,
  noSalesRestFactor: 1.1,
  addExactMinClicks: 10,
  addExactMinUnits: 3,
};

export interface BasePlacement {
  campaignId: string;
  adGroupId: string;
  placementType: string;
  impressions: number;
  clicks: number;
  cost: number;
  units: number;
  revenue: number;
  /** Live bid on this placement before the run. */
  currentBid: number | null;
}

export interface BaseSearchTerm {
  campaignId: string;
  adGroupId: string;
  term: string;
  impressions: number;
  clicks: number;
  cost: number;
  units: number;
  revenue: number;
  /** Already targeted as PHRASE / EXACT in this ad group. */
  alreadyTargeted: boolean;
}

export interface BaseNoSalesAdGroup {
  campaignId: string;
  adGroupId: string;
  restOfSearchBid: number;
}

export const BASE_PLACEMENTS: BasePlacement[] = [
  {
    "campaignId": "4A11W3YHWW1V",
    "adGroupId": "M9GORLT28OAE",
    "placementType": "Product Page",
    "impressions": 362597,
    "clicks": 21831,
    "cost": 109155.0,
    "units": 307,
    "revenue": 822592.0,
    "currentBid": 5.0
  },
  {
    "campaignId": "4A11W3YHWW1V",
    "adGroupId": "M9GORLT28OAE",
    "placementType": "Rest of Browse Listings Page",
    "impressions": 24726,
    "clicks": 1377,
    "cost": 4957.2,
    "units": 6,
    "revenue": 13646.0,
    "currentBid": 3.6
  },
  {
    "campaignId": "4A11W3YHWW1V",
    "adGroupId": "M9GORLT28OAE",
    "placementType": "Rest of Search Listings Page",
    "impressions": 4103,
    "clicks": 171,
    "cost": 1819.33,
    "units": 3,
    "revenue": 6873.0,
    "currentBid": 8.27
  },
  {
    "campaignId": "4A11W3YHWW1V",
    "adGroupId": "M9GORLT28OAE",
    "placementType": "Top of Browse Listings Page",
    "impressions": 7365,
    "clicks": 807,
    "cost": 2905.2,
    "units": 25,
    "revenue": 91884.0,
    "currentBid": 3.6
  },
  {
    "campaignId": "4A11W3YHWW1V",
    "adGroupId": "M9GORLT28OAE",
    "placementType": "Top of Search Listings Page",
    "impressions": 38914,
    "clicks": 5252,
    "cost": 99616.14,
    "units": 342,
    "revenue": 927397.0,
    "currentBid": 8.27
  },
  {
    "campaignId": "D5J604ZLL81I",
    "adGroupId": "ZMNPCSP6MZGB",
    "placementType": "Product Page",
    "impressions": 590784,
    "clicks": 15574,
    "cost": 155740.0,
    "units": 109,
    "revenue": 917304.0,
    "currentBid": 5.0
  },
  {
    "campaignId": "D5J604ZLL81I",
    "adGroupId": "ZMNPCSP6MZGB",
    "placementType": "Rest of Browse Listings Page",
    "impressions": 149558,
    "clicks": 2660,
    "cost": 9576.0,
    "units": 7,
    "revenue": 60192.0,
    "currentBid": 3.6
  },
  {
    "campaignId": "D5J604ZLL81I",
    "adGroupId": "ZMNPCSP6MZGB",
    "placementType": "Rest of Search Listings Page",
    "impressions": 366041,
    "clicks": 17779,
    "cost": 177530.0,
    "units": 199,
    "revenue": 1653562.0,
    "currentBid": 5.0
  },
  {
    "campaignId": "D5J604ZLL81I",
    "adGroupId": "ZMNPCSP6MZGB",
    "placementType": "Top of Browse Listings Page",
    "impressions": 5507,
    "clicks": 338,
    "cost": 1216.8,
    "units": 4,
    "revenue": 29430.0,
    "currentBid": 3.6
  },
  {
    "campaignId": "D5J604ZLL81I",
    "adGroupId": "ZMNPCSP6MZGB",
    "placementType": "Top of Search Listings Page",
    "impressions": 88684,
    "clicks": 7497,
    "cost": 112065.0,
    "units": 175,
    "revenue": 1455128.0,
    "currentBid": 5.0
  },
  {
    "campaignId": "T22IHZ4X5MRX",
    "adGroupId": "8YS88S37YVAY",
    "placementType": "Product Page",
    "impressions": 214354,
    "clicks": 5174,
    "cost": 51740.0,
    "units": 41,
    "revenue": 351861.0,
    "currentBid": 10.0
  },
  {
    "campaignId": "T22IHZ4X5MRX",
    "adGroupId": "8YS88S37YVAY",
    "placementType": "Rest of Browse Listings Page",
    "impressions": 40473,
    "clicks": 673,
    "cost": 2422.8,
    "units": 2,
    "revenue": 13590.0,
    "currentBid": 3.6
  },
  {
    "campaignId": "T22IHZ4X5MRX",
    "adGroupId": "8YS88S37YVAY",
    "placementType": "Rest of Search Listings Page",
    "impressions": 480337,
    "clicks": 19247,
    "cost": 780586.76,
    "units": 194,
    "revenue": 1600507.0,
    "currentBid": 40.1
  },
  {
    "campaignId": "T22IHZ4X5MRX",
    "adGroupId": "8YS88S37YVAY",
    "placementType": "Top of Browse Listings Page",
    "impressions": 1155,
    "clicks": 112,
    "cost": 403.2,
    "units": 2,
    "revenue": 11082.0,
    "currentBid": 3.6
  },
  {
    "campaignId": "T22IHZ4X5MRX",
    "adGroupId": "8YS88S37YVAY",
    "placementType": "Top of Search Listings Page",
    "impressions": 121384,
    "clicks": 8564,
    "cost": 345559.29,
    "units": 116,
    "revenue": 906377.0,
    "currentBid": 40.1
  },
  {
    "campaignId": "TWOMHXDCVCPG",
    "adGroupId": "OQSTYZCJWXVQ",
    "placementType": "Product Page",
    "impressions": 487428,
    "clicks": 12583,
    "cost": 125830.0,
    "units": 87,
    "revenue": 742744.0,
    "currentBid": 10.0
  },
  {
    "campaignId": "TWOMHXDCVCPG",
    "adGroupId": "OQSTYZCJWXVQ",
    "placementType": "Rest of Browse Listings Page",
    "impressions": 131123,
    "clicks": 2198,
    "cost": 7912.8,
    "units": 6,
    "revenue": 44240.0,
    "currentBid": 3.6
  },
  {
    "campaignId": "TWOMHXDCVCPG",
    "adGroupId": "OQSTYZCJWXVQ",
    "placementType": "Rest of Search Listings Page",
    "impressions": 18345,
    "clicks": 1254,
    "cost": 31513.66,
    "units": 40,
    "revenue": 396512.0,
    "currentBid": 12.6
  },
  {
    "campaignId": "TWOMHXDCVCPG",
    "adGroupId": "OQSTYZCJWXVQ",
    "placementType": "Top of Browse Listings Page",
    "impressions": 5773,
    "clicks": 354,
    "cost": 1274.4,
    "units": 3,
    "revenue": 21889.0,
    "currentBid": 3.6
  },
  {
    "campaignId": "TWOMHXDCVCPG",
    "adGroupId": "OQSTYZCJWXVQ",
    "placementType": "Top of Search Listings Page",
    "impressions": 17847,
    "clicks": 2500,
    "cost": 64257.07,
    "units": 109,
    "revenue": 918286.0,
    "currentBid": 12.6
  },
  {
    "campaignId": "U4NRMZRQQQJY",
    "adGroupId": "3CEJJUCXAN03",
    "placementType": "Product Page",
    "impressions": 86978,
    "clicks": 5478,
    "cost": 54780.0,
    "units": 42,
    "revenue": 124925.0,
    "currentBid": 10.0
  },
  {
    "campaignId": "U4NRMZRQQQJY",
    "adGroupId": "3CEJJUCXAN03",
    "placementType": "Rest of Search Listings Page",
    "impressions": 56303,
    "clicks": 4129,
    "cost": 41290.0,
    "units": 29,
    "revenue": 90016.0,
    "currentBid": 10.0
  },
  {
    "campaignId": "U4NRMZRQQQJY",
    "adGroupId": "3CEJJUCXAN03",
    "placementType": "Top of Browse Listings Page",
    "impressions": 495,
    "clicks": 62,
    "cost": 223.2,
    "units": 1,
    "revenue": 2999.0,
    "currentBid": 3.6
  },
  {
    "campaignId": "U4NRMZRQQQJY",
    "adGroupId": "3CEJJUCXAN03",
    "placementType": "Top of Search Listings Page",
    "impressions": 59251,
    "clicks": 5890,
    "cost": 88350.0,
    "units": 113,
    "revenue": 317556.0,
    "currentBid": 15.0
  }
];

export const BASE_SEARCH_TERMS: BaseSearchTerm[] = [
  {
    "campaignId": "4A11W3YHWW1V",
    "adGroupId": "M9GORLT28OAE",
    "term": "gravity water purifier",
    "impressions": 212,
    "clicks": 41,
    "cost": 469.86,
    "units": 0,
    "revenue": 0.0,
    "alreadyTargeted": false
  },
  {
    "campaignId": "4A11W3YHWW1V",
    "adGroupId": "M9GORLT28OAE",
    "term": "non electric water purifier",
    "impressions": 284,
    "clicks": 84,
    "cost": 694.68,
    "units": 0,
    "revenue": 0.0,
    "alreadyTargeted": false
  },
  {
    "campaignId": "D5J604ZLL81I",
    "adGroupId": "ZMNPCSP6MZGB",
    "term": "ro water purifier",
    "impressions": 1265,
    "clicks": 88,
    "cost": 440.0,
    "units": 0,
    "revenue": 0.0,
    "alreadyTargeted": false
  },
  {
    "campaignId": "T22IHZ4X5MRX",
    "adGroupId": "8YS88S37YVAY",
    "term": "aquaguard water purifier",
    "impressions": 1924,
    "clicks": 71,
    "cost": 2847.1,
    "units": 0,
    "revenue": 0.0,
    "alreadyTargeted": false
  },
  {
    "campaignId": "T22IHZ4X5MRX",
    "adGroupId": "8YS88S37YVAY",
    "term": "pureit water purifier",
    "impressions": 269,
    "clicks": 13,
    "cost": 521.3,
    "units": 0,
    "revenue": 0.0,
    "alreadyTargeted": false
  },
  {
    "campaignId": "T22IHZ4X5MRX",
    "adGroupId": "8YS88S37YVAY",
    "term": "ro water purifier",
    "impressions": 1153,
    "clicks": 51,
    "cost": 2251.39,
    "units": 0,
    "revenue": 0.0,
    "alreadyTargeted": false
  },
  {
    "campaignId": "T22IHZ4X5MRX",
    "adGroupId": "8YS88S37YVAY",
    "term": "water purifiers",
    "impressions": 367,
    "clicks": 24,
    "cost": 962.4,
    "units": 0,
    "revenue": 0.0,
    "alreadyTargeted": false
  },
  {
    "campaignId": "T22IHZ4X5MRX",
    "adGroupId": "8YS88S37YVAY",
    "term": "water purifiers for homes",
    "impressions": 290,
    "clicks": 19,
    "cost": 761.9,
    "units": 0,
    "revenue": 0.0,
    "alreadyTargeted": false
  },
  {
    "campaignId": "TWOMHXDCVCPG",
    "adGroupId": "OQSTYZCJWXVQ",
    "term": "pureit",
    "impressions": 750,
    "clicks": 58,
    "cost": 1363.0,
    "units": 0,
    "revenue": 0.0,
    "alreadyTargeted": false
  },
  {
    "campaignId": "TWOMHXDCVCPG",
    "adGroupId": "OQSTYZCJWXVQ",
    "term": "pureit wave plus",
    "impressions": 89,
    "clicks": 19,
    "cost": 470.25,
    "units": 0,
    "revenue": 0.0,
    "alreadyTargeted": false
  },
  {
    "campaignId": "D5J604ZLL81I",
    "adGroupId": "ZMNPCSP6MZGB",
    "term": "water purifier",
    "impressions": 5003,
    "clicks": 386,
    "cost": 1930.0,
    "units": 8,
    "revenue": 56652.0,
    "alreadyTargeted": false
  },
  {
    "campaignId": "4A11W3YHWW1V",
    "adGroupId": "M9GORLT28OAE",
    "term": "kent ro purifier",
    "impressions": 5200,
    "clicks": 52,
    "cost": 1560,
    "units": 0,
    "revenue": 0,
    "alreadyTargeted": false
  },
  {
    "campaignId": "D5J604ZLL81I",
    "adGroupId": "ZMNPCSP6MZGB",
    "term": "ro water purifier 15 litre",
    "impressions": 9100,
    "clicks": 77,
    "cost": 3850,
    "units": 0,
    "revenue": 0,
    "alreadyTargeted": false
  },
  {
    "campaignId": "T22IHZ4X5MRX",
    "adGroupId": "8YS88S37YVAY",
    "term": "best water purifier under 10000",
    "impressions": 2400,
    "clicks": 30,
    "cost": 900,
    "units": 0,
    "revenue": 0,
    "alreadyTargeted": false
  },
  {
    "campaignId": "4A11W3YHWW1V",
    "adGroupId": "M9GORLT28OAE",
    "term": "water purifier service",
    "impressions": 800,
    "clicks": 22,
    "cost": 300,
    "units": 0,
    "revenue": 0,
    "alreadyTargeted": false
  },
  {
    "campaignId": "D5J604ZLL81I",
    "adGroupId": "ZMNPCSP6MZGB",
    "term": "aquaguard ro",
    "impressions": 12000,
    "clicks": 140,
    "cost": 5600,
    "units": 6,
    "revenue": 46000,
    "alreadyTargeted": true
  },
  {
    "campaignId": "T22IHZ4X5MRX",
    "adGroupId": "8YS88S37YVAY",
    "term": "eureka forbes aquasure",
    "impressions": 6100,
    "clicks": 64,
    "cost": 2560,
    "units": 5,
    "revenue": 41000,
    "alreadyTargeted": false
  },
  {
    "campaignId": "4A11W3YHWW1V",
    "adGroupId": "M9GORLT28OAE",
    "term": "kent grand plus",
    "impressions": 1500,
    "clicks": 12,
    "cost": 300,
    "units": 1,
    "revenue": 9000,
    "alreadyTargeted": false
  }
];

export const BASE_NO_SALES_AD_GROUPS: BaseNoSalesAdGroup[] = [
  { campaignId: "N77ZQ4D2KPLA", adGroupId: "G1H8T5W0CMXE", restOfSearchBid: 3.0 },
  { campaignId: "N77ZQ4D2KPLA", adGroupId: "R6B2K9V3JDQY", restOfSearchBid: 2.5 },
];