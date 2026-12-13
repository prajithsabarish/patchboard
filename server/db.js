import { MongoClient } from 'mongodb';

export async function openDatabase({
  uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017',
  name = process.env.MONGODB_DB || 'patchboard',
} = {}) {
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 5000 });
  try {
    await client.connect();
    const issues = client.db(name).collection('issues');
    await issues.createIndex({ createdAt: -1, _id: -1 });
    return { client, issues };
  } catch (error) {
    await client.close();
    throw error;
  }
}
