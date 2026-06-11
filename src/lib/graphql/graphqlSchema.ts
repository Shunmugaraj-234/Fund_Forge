import { gql } from 'graphql-tag';
import { typeDefs as schemaString } from '@/lib/schemas';

// graphql-tag is optional; we just return the raw schema string to Apollo
export const typeDefs = schemaString;

