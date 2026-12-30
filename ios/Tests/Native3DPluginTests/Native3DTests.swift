import XCTest
@testable import Native3DPlugin

final class Native3DTests: XCTestCase {
    func testGetPluginVersion() {
        let implementation = Native3D()
        XCTAssertEqual("9.0.0", implementation.getPluginVersion())
    }

    func testListModels() {
        let implementation = Native3D()
        XCTAssertEqual(
            ["metallic-torus", "crystal-icosahedron", "product-box", "planetary-sphere"],
            implementation.listModels()
        )
    }

    func testParseHexColor() {
        let color = Native3D.parseColor(hex: "#ff8000")
        var red: CGFloat = 0
        var green: CGFloat = 0
        var blue: CGFloat = 0
        var alpha: CGFloat = 0
        color.getRed(&red, green: &green, blue: &blue, alpha: &alpha)
        XCTAssertEqual(red, 1.0, accuracy: 0.01)
        XCTAssertEqual(green, 128.0 / 255.0, accuracy: 0.01)
        XCTAssertEqual(blue, 0.0, accuracy: 0.01)
        XCTAssertEqual(alpha, 1.0, accuracy: 0.01)
    }

    func testProducerCommands() {
        let producer = Native3DProducer()
        XCTAssertEqual(producer.producerType, "native-3d")
        XCTAssertNotNil(producer.handleCommand("setCamera", payload: ["yaw": "1.2", "pitch": "0.3", "distance": "4.0"]))
        XCTAssertNotNil(producer.handleCommand("setMaterial", payload: ["metalness": "0.7", "roughness": "0.2", "colorHex": "#22d3ee"]))
        XCTAssertNotNil(producer.handleCommand("loadModel", payload: ["builtIn": "crystal-icosahedron", "autoRotate": "false"]))
        XCTAssertNil(producer.handleCommand("unknownCommand", payload: [:]))
    }
}
