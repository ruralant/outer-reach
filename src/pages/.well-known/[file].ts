import type { APIRoute, GetStaticPaths } from "astro";
import {
  ATPROTO_DID,
  ATPROTO_HANDLE,
  ATPROTO_HOST,
  ATPROTO_ON,
  ATPROTO_SIGNING_KEY,
  PUBLICATION_URIS,
} from "../../lib/atproto";

// The account's identity: who hosts it and which key signs for it. https://atproto.com/specs/did
const didDocument = {
  "@context": ["https://www.w3.org/ns/did/v1", "https://w3id.org/security/multikey/v1"],
  id: ATPROTO_DID,
  alsoKnownAs: [`at://${ATPROTO_HANDLE}`],
  verificationMethod: [
    {
      id: `${ATPROTO_DID}#atproto`,
      type: "Multikey",
      controller: ATPROTO_DID,
      publicKeyMultibase: ATPROTO_SIGNING_KEY,
    },
  ],
  service: [
    {
      id: "#atproto_pds",
      type: "AtprotoPersonalDataServer",
      serviceEndpoint: ATPROTO_HOST,
    },
  ],
};

const files: Record<string, string> = {
  "did.json": JSON.stringify(didDocument),
  // Lets the account use the domain as its handle: https://atproto.com/specs/handle
  "atproto-did": ATPROTO_DID,
  // Prove each publication belongs to this domain: https://standard.site/docs/verification/
  "site.standard.publication": PUBLICATION_URIS.en,
  // Asked for as site.standard.publication/it, which can't be a file beside one of that name:
  // vercel.json rewrites it here
  "site.standard.publication.it": PUBLICATION_URIS.it,
};

export const getStaticPaths = (() =>
  ATPROTO_ON
    ? Object.entries(files).map(([file, body]) => ({ params: { file }, props: { body } }))
    : []) satisfies GetStaticPaths;

export const GET: APIRoute<{ body: string }> = ({ props }) => new Response(props.body);
