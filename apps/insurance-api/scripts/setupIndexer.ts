/*
  Usage:
  npm run setup:indexer
*/

import { AzureKeyCredential } from "@azure/core-auth";
import { SearchIndexerClient } from "@azure/search-documents";

const requiredEnv = (k: string) => {
  const v = process.env[k];
  if (!v) throw new Error(`Missing env: ${k}`);
  return v;
};

const AZURE_SEARCH_ENDPOINT = requiredEnv("AZURE_SEARCH_ENDPOINT");
const AZURE_SEARCH_API_KEY = requiredEnv("AZURE_SEARCH_API_KEY");
const AZURE_SEARCH_INDEX_NAME = requiredEnv("AZURE_SEARCH_INDEX_NAME");
const AZURE_SEARCH_DATASOURCE_NAME = process.env["AZURE_SEARCH_DATASOURCE_NAME"] || "openscope-blob-ds";
const AZURE_SEARCH_INDEXER_NAME = process.env["AZURE_SEARCH_INDEXER_NAME"] || "openscope-blob-indexer";
const AZURE_STORAGE_CONNECTION_STRING = requiredEnv("AZURE_STORAGE_CONNECTION_STRING");
const AZURE_STORAGE_CONTAINER = requiredEnv("AZURE_STORAGE_CONTAINER");

const indexerClient = new SearchIndexerClient(
  AZURE_SEARCH_ENDPOINT,
  new AzureKeyCredential(AZURE_SEARCH_API_KEY)
);

async function main() {
  await indexerClient.createOrUpdateDataSourceConnection({
    name: AZURE_SEARCH_DATASOURCE_NAME,
    type: "azureblob",
    connectionString: AZURE_STORAGE_CONNECTION_STRING,
    container: { name: AZURE_STORAGE_CONTAINER },
    description: "OpenScope plan PDFs",
  });

  const indexer: any = {
    name: AZURE_SEARCH_INDEXER_NAME,
    dataSourceName: AZURE_SEARCH_DATASOURCE_NAME,
    targetIndexName: AZURE_SEARCH_INDEX_NAME,
    fieldMappings: [
      {
        sourceFieldName: "metadata_storage_path",
        targetFieldName: "id",
        mappingFunction: { name: "base64Encode" },
      },
    ],
    outputFieldMappings: [
      {
        sourceFieldName: "/document/metadata/planid",
        targetFieldName: "metadata_planid",
      },
    ],
    parameters: {
      configuration: {
        dataToExtract: "contentAndMetadata",
        parsingMode: "default",
        failOnUnsupportedContentType: false,
      },
    },
  };

  await indexerClient.createOrUpdateIndexer(indexer);
  await indexerClient.runIndexer(AZURE_SEARCH_INDEXER_NAME);

  console.log(
    JSON.stringify(
      {
        status: "indexer_started",
        indexer: AZURE_SEARCH_INDEXER_NAME,
        dataSource: AZURE_SEARCH_DATASOURCE_NAME,
        targetIndex: AZURE_SEARCH_INDEX_NAME,
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
