/*
  Usage:
  npm run create:index
*/

import { AzureKeyCredential } from "@azure/core-auth";
import { SearchIndexClient } from "@azure/search-documents";

const requiredEnv = (k: string) => {
  const v = process.env[k];
  if (!v) throw new Error(`Missing env: ${k}`);
  return v;
};

const AZURE_SEARCH_ENDPOINT = requiredEnv("AZURE_SEARCH_ENDPOINT");
const AZURE_SEARCH_API_KEY = requiredEnv("AZURE_SEARCH_API_KEY");
const AZURE_SEARCH_INDEX_NAME = requiredEnv("AZURE_SEARCH_INDEX_NAME");
const searchIndexClient = new SearchIndexClient(
  AZURE_SEARCH_ENDPOINT,
  new AzureKeyCredential(AZURE_SEARCH_API_KEY)
);

async function main() {
  const indexName = AZURE_SEARCH_INDEX_NAME;

  const index: any = {
    name: indexName,
    fields: [
      {
        name: "id",
        type: "Edm.String",
        key: true,
        searchable: false,
        filterable: false,
        sortable: false,
        facetable: false,
      },
      {
        name: "metadata_storage_name",
        type: "Edm.String",
        searchable: true,
        filterable: false,
        sortable: true,
        facetable: false,
      },
      {
        name: "metadata_storage_path",
        type: "Edm.String",
        searchable: false,
        filterable: false,
        sortable: false,
        facetable: false,
      },
      {
        name: "metadata_storage_last_modified",
        type: "Edm.DateTimeOffset",
        searchable: false,
        filterable: true,
        sortable: true,
        facetable: false,
      },
      {
        name: "metadata_planid",
        type: "Edm.String",
        searchable: false,
        filterable: true,
        sortable: false,
        facetable: true,
      },
      {
        name: "content",
        type: "Edm.String",
        searchable: true,
        filterable: false,
        sortable: false,
        facetable: false,
        analyzerName: "en.microsoft",
      },
    ],
    suggesters: [
      {
        name: "file-suggester",
        sourceFields: ["metadata_storage_name", "content"],
      },
    ],
  };

  try {
    await searchIndexClient.getIndex(indexName);
    await searchIndexClient.createOrUpdateIndex(index);
    console.log(JSON.stringify({ status: "updated", index: indexName }, null, 2));
  } catch (e) {
    await searchIndexClient.createIndex(index);
    console.log(JSON.stringify({ status: "created", index: indexName }, null, 2));
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});


