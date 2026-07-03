import { discoverContacts } from "../services/scraper/contactExtractor.js";
import { runFullAudit } from "../services/audit/auditOrchestrator.js";
import { sendAuditEmail } from "../services/emailService.js";
import { Lead, AuditReport } from "../models/index.js";
import { v4 as uuidv4 } from "uuid";
import axios from "axios";
import crypto from "crypto";
import { discoverCompaniesFromGoogle } from "../services/scraper/leadDiscovery.service.js";
import { extractLinkedinUrl } from "../services/scraper/linkedinExtractor.service.js";

// GET /search  — Search form page
export const searchForm = (req, res) => {
  res.render("search/index", {
    title: "Search & Discover Leads",
    flash: { success: req.flash("success"), error: req.flash("error") },
  });
};

export const discoverCompanies = async (req, res) => {
  try {
    const { industry, city, area, limit } = req.body;

    const companies = await discoverCompaniesFromGoogle({
      industry,
      city,
      area,
      limit,
    });

    let inserted = 0;
    let existing = 0;
    let skipped = 0;

    for (const company of companies) {
      console.log(`Processing : ${company.companyName}`);

      /**
       * Visit website and find LinkedIn URL
       */
      const linkedinUrl = await extractLinkedinUrl(company.companyUrl);

      /**
       * Skip company if LinkedIn not found
       */
      if (!linkedinUrl) {
        skipped++;
        continue;
      }

      const [lead, created] = await Lead.findOrCreate({
        where: {
          companyUrl: company.companyUrl,
        },

        defaults: {
          companyName: company.companyName,

          companyUrl: company.companyUrl,

          linkedinUrl,

          industry: company.industry,

          area: company.address,

          phone: company.phone || null,

          companySize: "small",

          trafficLevel: "medium",

          trackingToken: crypto.randomUUID(),

          status: "scraped",
        },
      });

      if (created) inserted++;
      else existing++;
    }

    console.log("=================================");
    console.log("Total Found :", companies.length);
    console.log("Inserted    :", inserted);
    console.log("Existing    :", existing);
    console.log("Skipped     :", skipped);
    console.log("=================================");

    req.flash(
      "success",
      `${inserted} new leads added. ${existing} already existed. ${skipped} skipped (LinkedIn not found).`,
    );

    return res.redirect("/leads");
  } catch (error) {
    console.error(error);

    req.flash("error", "Unable to discover companies.");

    return res.redirect("/search");
  }
};

export const searchCompany = async (req, res) => {
  try {
    const {
      companyName,

      city,

      industry,
    } = req.body;

    const query = `${companyName} ${city || ""} ${industry || ""}`;

    const response = await axios.get(
      "https://serpapi.com/search.json",

      {
        params: {
          engine: "google",

          q: query,

          api_key: process.env.SERP_API_KEY,
        },
      },
    );

    return res.render("company-result", {
      company: response.data,
    });
  } catch (err) {
    console.log(err);

    return res.redirect("/search");
  }
};

export const bulkSearch = async (req, res) => {
  try {
    const companies = req.body.companies

      .split("\n")

      .map((item) => item.trim())

      .filter(Boolean);

    let results = [];

    for (const company of companies) {
      const response = await axios.get(
        "https://serpapi.com/search.json",

        {
          params: {
            engine: "google",

            q: company,

            api_key: process.env.SERP_API_KEY,
          },
        },
      );

      results.push({
        company,

        result: response.data,
      });
    }

    return res.render("bulk-result", {
      companies: results,
    });
  } catch (err) {
    console.log(err);

    return res.redirect("/search");
  }
};
