require("dotenv").config();

const mongoose = require("mongoose");
const Scanner = require("./src/Models/scannerModel");
const { validateConfig } = require("./Utils/scannerConfig");
const defaults = require("./Utils/defaultScanners");

(async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);

    console.log("MongoDB connected");

    const questionnaire = defaults.find(
      (scanner) => scanner.key === "questionnaire"
    );

    if (!questionnaire) {
      throw new Error(
        "Questionnaire scanner not found in Utils/defaultScanners.js"
      );
    }

    console.log(
      "Found questionnaire in defaultScanners.js"
    );

    const errors = validateConfig(
      questionnaire.engine,
      questionnaire.config
    );

    if (errors.length > 0) {
      throw new Error(
        `Questionnaire validation failed:\n${errors.join("\n")}`
      );
    }

    console.log(
      "✓ Questionnaire configuration is valid"
    );

    const result = await Scanner.updateOne(
      { key: "questionnaire" },
      {
        $set: questionnaire,
      }
    );

    if (result.matchedCount === 0) {
      console.log(
        "Questionnaire does not exist. Creating it..."
      );

      await Scanner.create(questionnaire);

      console.log(
        "✓ Questionnaire created successfully"
      );
    } else if (result.modifiedCount === 1) {
      console.log(
        "✓ Questionnaire updated successfully"
      );
    } else {
      console.log(
        "✓ Questionnaire already has the same configuration"
      );
    }

    console.log("Done.");
  } catch (error) {
    console.error("❌ Error:");
    console.error(error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
})();