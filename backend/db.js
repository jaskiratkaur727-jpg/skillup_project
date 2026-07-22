const fs = require('fs/promises');
const path = require('path');

const dataFile = path.join(__dirname, 'students.json');

async function readStudents() {
  try {
    const contents = await fs.readFile(dataFile, 'utf8');
    const students = JSON.parse(contents || '[]');
    return Array.isArray(students) ? students : [];
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
}

async function writeStudents(students) {
  await fs.writeFile(dataFile, JSON.stringify(students, null, 2), 'utf8');
}

module.exports = { readStudents, writeStudents };
