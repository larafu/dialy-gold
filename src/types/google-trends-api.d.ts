declare module "google-trends-api" {
  interface TrendsOptions {
    keyword?: string | string[];
    geo?: string;
    hl?: string;
    timezone?: number;
    startTime?: Date;
    endTime?: Date;
    category?: number;
    property?: string;
    resolution?: string;
    granularTimeResolution?: boolean;
    agent?: import("https").Agent;
  }

  interface DailyTrendsOptions {
    geo: string;
    trendDate?: Date;
    hl?: string;
    timezone?: number;
    ns?: number;
    agent?: import("https").Agent;
  }

  interface RealTimeTrendsOptions {
    geo: string;
    category?: string;
    hl?: string;
    timezone?: number;
    agent?: import("https").Agent;
  }

  interface AutoCompleteOptions {
    keyword: string;
    hl?: string;
    timezone?: number;
    agent?: import("https").Agent;
  }

  const googleTrends: {
    autoComplete(options: AutoCompleteOptions): Promise<string>;
    dailyTrends(options: DailyTrendsOptions): Promise<string>;
    interestByRegion(options: TrendsOptions): Promise<string>;
    interestOverTime(options: TrendsOptions): Promise<string>;
    realTimeTrends(options: RealTimeTrendsOptions): Promise<string>;
    relatedQueries(options: TrendsOptions): Promise<string>;
    relatedTopics(options: TrendsOptions): Promise<string>;
  };

  export default googleTrends;
}
