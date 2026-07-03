
import { discoverContacts } from "../services/scraper/contactExtractor.js";
import { runFullAudit } from "../services/audit/auditOrchestrator.js";
import { sendAuditEmail } from "../services/emailService.js";
import { Lead, AuditReport } from "../models/index.js";
import { v4 as uuidv4 } from "uuid";
import axios from "axios";
import crypto from "crypto";
 import { discoverCompaniesFromGoogle } from "../services/scraper/leadDiscovery.service.js";


// GET /search  — Search form page
export const searchForm = (req, res) => {
  res.render("search/index", {
    title: "Search & Discover Leads",
    flash: { success: req.flash("success"), error: req.flash("error") },
  });
};


export const discoverCompanies = async (req, res) => {
  try {
    const {
      industry,
      city,
      area,
      limit,
      autoAudit,
      extractContacts,
      autoEmail,
      findDecisionMaker,
    } = req.body;

    // Discover companies from Google
    const companies = await discoverCompaniesFromGoogle({
      industry,
      city,
      area,
      limit,
    });

    let inserted = 0;
    let existing = 0;

    for (const company of companies) {
      const [lead, created] = await Lead.findOrCreate({
        where: {
          companyUrl: company.companyUrl,
        },

        defaults: {
          companyName: company.companyName,
          companyUrl: company.companyUrl,

          industry: company.industry,
          area: company.address,

          phone: company.phone || null,

          companySize: "small",
          trafficLevel: "medium",

          trackingToken: crypto.randomUUID(),

          status: "scraped",
        },
      });

      if (created) {
        inserted++;
      } else {
        existing++;
      }
    }

    console.log("=====================================");
    console.log(`Total Found     : ${companies.length}`);
    console.log(`Inserted Leads  : ${inserted}`);
    console.log(`Existing Leads  : ${existing}`);
    console.log("=====================================");

    // Next Stage
    // if(extractContacts){...}
    // if(autoAudit){...}
    // if(autoEmail){...}

    req.flash(
      "success",
      `${inserted} new leads added successfully. ${existing} already existed.`
    );

    return res.redirect("/leads");
  } catch (error) {
    console.error("Lead Discovery Error:", error);

    req.flash("error", "Unable to discover companies.");

    return res.redirect("/search");
  }
};

// export const discoverCompanies = async (req, res) => {
//   try {
//     const {
//       industry,
//       city,
//       area,
//       limit,
//       autoAudit,
//       extractContacts,
//       autoEmail,
//       findDecisionMaker,
//     } = req.body;

//     // Build Google Search Query
//     const query = `${industry} companies in ${city} ${area || ""}`.trim();

//     // Search using SerpAPI
//     const response = await axios.get(process.env.SERP_API_URL, {
//       params: {
//         engine: process.env.SERP_ENGINE,
//         q: query,
//         api_key: process.env.SERP_API_KEY,
//         num: limit || process.env.DEFAULT_SEARCH_LIMIT,
//       },
//     });

//     const companies = response.data.local_results?.places || [];

//     let inserted = 0;
//     let existing = 0;

//     // Save Leads
//     for (const company of companies) {
//       const website = company.links?.website || "";

//       // Skip if website doesn't exist
//       if (!website) continue;

//       const [lead, created] = await Lead.findOrCreate({
//         where: {
//           companyUrl: website,
//         },
//         defaults: {
//           companyName: company.title || "",
//           companyUrl: website,
//           industry,
//           area: company.address || area || city,
//           phone: company.phone || null,

//           companySize: "small",
//           trafficLevel: "medium",

//           trackingToken: crypto.randomUUID(),

//           status: "scraped",
//         },
//       });

//       if (created) {
//         inserted++;
//       } else {
//         existing++;
//       }

//     }

//     return res.redirect("/leads");
//   } catch (err) {
//     console.error("Discover Companies Error:", err);

//     return res.status(500).json({
//       success: false,
//       message: err.message,
//     });
//   }
// };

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
