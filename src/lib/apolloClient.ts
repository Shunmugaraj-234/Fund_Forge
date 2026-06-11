import { ApolloClient, InMemoryCache, HttpLink, split } from "@apollo/client";
import { GraphQLWsLink } from "@apollo/client/link/subscriptions";
import { getMainDefinition } from "@apollo/client/utilities";
import { createClient } from "graphql-ws";

let cachedClient: ApolloClient<any> | null = null;

export function getApolloClient(token: string | null): ApolloClient<any> {
  if (cachedClient) {
    return cachedClient;
  }

  const httpLink = new HttpLink({
    uri: "/api/graphql",
    headers: token
      ? {
          authorization: `Bearer ${token}`,
        }
      : {},
  });

  let wsLink: GraphQLWsLink | null = null;
  if (typeof window !== "undefined") {
    wsLink = new GraphQLWsLink(
      createClient({
        url: typeof window !== "undefined" ? `ws://${window.location.host}/api/ws` : "",
        lazy: true,
        retryAttempts: 5,
        shouldRetry: () => true,
        connectionParams: () => ({
          authorization: token ? `Bearer ${token}` : "",
        }),
      })
    );
  }

  const link =
    wsLink && typeof window !== "undefined"
      ? split(
          ({ query }) => {
            const def = getMainDefinition(query);
            return (
              def.kind === "OperationDefinition" &&
              def.operation === "subscription"
            );
          },
          wsLink,
          httpLink
        )
      : httpLink;

  const client = new ApolloClient({
    link,
    cache: new InMemoryCache({
      typePolicies: {
        Query: {
          fields: {
            startups: { keyArgs: false },
            investors: { keyArgs: false },
            notifications: { keyArgs: false },
          },
        },
      },
    }),
    defaultOptions: {
      watchQuery: { errorPolicy: "all" },
      query: { errorPolicy: "all" },
      mutate: { errorPolicy: "all" },
    },
  });

  cachedClient = client;
  return client;
}
