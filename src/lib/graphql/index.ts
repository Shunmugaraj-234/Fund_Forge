import { makeExecutableSchema } from "@graphql-tools/schema";
import { makeExecutableSchema } from "@graphql-tools/schema";
import { typeDefs } from "@/lib/graphql/graphqlSchema";
import { resolversSupabase } from "@/lib/graphql/resolversSupabase";

export const schema = makeExecutableSchema({
  typeDefs,
  resolvers: resolversSupabase,
});


