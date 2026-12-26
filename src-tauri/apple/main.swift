// Asks the language model that comes with macOS (Apple Intelligence). A program of its own, because only Swift can
// reach the model, and only macOS 26 and later have it.
//
//   resumiere-ai status   whether there is a model to ask, as JSON
//   resumiere-ai ask      a question as JSON on standard input, the answer as JSON on standard output
import Foundation
#if canImport(FoundationModels)
  import FoundationModels
#endif

func say(_ answer: [String: Any]) -> Never {
  FileHandle.standardOutput.write((try? JSONSerialization.data(withJSONObject: answer)) ?? Data("{}".utf8))
  exit(0)
}

#if canImport(FoundationModels)
  @available(macOS 26.0, *)
  func state() -> String {
    switch SystemLanguageModel.default.availability {
    case .available: return "ready"
    case .unavailable(.appleIntelligenceNotEnabled): return "off"
    case .unavailable(.modelNotReady): return "loading"
    default: return "unsupported"
    }
  }

  /// What went wrong, in one of the words the app has a sentence for. Found by the name of the case, because
  /// macOS 27 has another type of error than 26, with other names.
  @available(macOS 26.0, *)
  func trouble(_ error: any Error) -> String {
    switch Mirror(reflecting: error).children.first?.label {
    case "exceededContextWindowSize", "contextSizeExceeded": return "long"
    case "guardrailViolation", "refusal": return "refused"
    case "unsupportedLanguageOrLocale": return "language"
    case "rateLimited", "concurrentRequests", "timeout": return "busy"
    case "assetsUnavailable": return "loading"
    default: return "other"
    }
  }

  @available(macOS 26.0, *)
  func answer(_ asked: [String: Any]) async -> [String: Any] {
    guard state() == "ready" else { return ["error": state()] }
    // Their own words may be about hard things, such as a trauma unit.
    let model = SystemLanguageModel(guardrails: .permissiveContentTransformations)
    let session = LanguageModelSession(model: model, instructions: asked["system"] as? String ?? "")
    var options = GenerationOptions()
    options.temperature = asked["temperature"] as? Double
    options.maximumResponseTokens = asked["limit"] as? Int
    do {
      return ["answer": try await session.respond(to: asked["prompt"] as? String ?? "", options: options).content]
    } catch {
      return ["error": trouble(error)]
    }
  }
#endif

let task = CommandLine.arguments.dropFirst().first
#if canImport(FoundationModels)
  if #available(macOS 26.0, *) {
    if task == "status" { say(["state": state()]) }
    let asked = try? JSONSerialization.jsonObject(with: FileHandle.standardInput.readDataToEndOfFile())
    say(await answer(asked as? [String: Any] ?? [:]))
  }
#endif
say(task == "status" ? ["state": "unsupported"] : ["error": "unsupported"])
